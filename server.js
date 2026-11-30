require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const Notes = require('./models/Notes');
const auth = require('./middleware/auth');

const app = express();
const port = process.env.PORT || 3000;
app.use(express.json());

// Health check route to confirm that the server is running.
app.get('/', (req, res) => {
	res.json({ status: 'ok' });
});

// Register a new user account.
app.post('/auth/register', async (req, res) => {
	const { username, email, password } = req.body;
	if (!username || !email || !password) {
		return res.status(400).json({ error: 'Username, email, and password are required' });
	}

	try {
		const hashedPassword = await bcrypt.hash(password, 10);
		const user = new User({ username, email, password: hashedPassword });
		await user.save();

		const safeUser = user.toObject();
		delete safeUser.password;
		return res.status(201).json(safeUser);
	} catch (error) {
		if (error.code === 11000) {
			return res.status(409).json({ error: 'Username or email already exists' });
		}
		return res.status(500).json({ error: 'Failed to register user' });
	}
});

// Authenticate a user and return a JSON Web Token.
app.post('/auth/login', async (req, res) => {
	const { email, password } = req.body;
	if (!email || !password) {
		return res.status(400).json({ error: 'Email and password are required' });
	}

	try {
		const user = await User.findOne({ email });
		if (!user || !(await bcrypt.compare(password, user.password))) {
			return res.status(401).json({ error: 'Invalid email or password' });
		}

		const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '3h' });
		const safeUser = user.toObject();
		delete safeUser.password;
		return res.status(200).json({ token, user: safeUser });
	} catch (error) {
		return res.status(500).json({ error: 'Failed to log in' });
	}
});

// Create a new note for the authenticated user.
app.post('/notes', auth, async (req, res) => {
	const { heading, content } = req.body;
	if (!heading) {
		return res.status(400).json({ error: 'Heading is required' });
	}

	try {
		const note = new Notes({ heading, content, userId: req.userId });
		await note.save();
		return res.status(201).json(note);
	} catch (error) {
		return res.status(500).json({ error: 'Failed to save note' });
	}
});

// Get all active notes belonging to the authenticated user.
app.get('/notes', auth, async (req, res) => {
	try {
		const notes = await Notes.find({ userId: req.userId, archived: false })
			.select('heading updatedAt')
			.sort({ updatedAt: -1 });
		return res.json(notes);
	} catch (error) {
		return res.status(500).json({ error: 'Failed to fetch notes' });
	}
});

// Get all archived notes belonging to the authenticated user.
app.get('/notes/archived', auth, async (req, res) => {
  try {
    const notes = await Notes.find({
      userId: req.userId,
      archived: true
    })
      .select('heading timeArchived')
      .sort({ timeArchived: -1 });

    return res.json(notes);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch archived notes' });
  }
});

// Get a specific active or archived note owned by the authenticated user.
app.get('/notes/:id', auth, async (req, res) => {
	const { id } = req.params;
	if (!mongoose.Types.ObjectId.isValid(id)) {
		return res.status(400).json({ error: 'Invalid note ID' });
	}

	try {
		const note = await Notes.findOne({ _id: id, userId: req.userId });
		if (!note) {
			return res.status(404).json({ error: 'Note not found' });
		}
		return res.json(note);
	} catch (error) {
		return res.status(500).json({ error: 'Failed to fetch note' });
	}
});

// Update the heading or content of an active note.
app.patch('/notes/:id', auth, async (req, res) => {
	const { id } = req.params;
	if (!mongoose.Types.ObjectId.isValid(id)) {
		return res.status(400).json({ error: 'Invalid note ID' });
	}

	const { heading, content } = req.body;
	if (heading === undefined && content === undefined) {
		return res.status(400).json({ error: 'Heading or content is required' });
	}

	try {
		const note = await Notes.findOne({ _id: id, userId: req.userId, archived: false });
		if (!note) {
			return res.status(404).json({ error: 'Note not found' });
		}

		if (heading !== undefined && (typeof heading !== 'string' || !heading.trim())) {
			return res.status(400).json({ error: 'Heading cannot be empty' });
		}
		if (heading !== undefined) {
			note.heading = heading;
        }
		if (content !== undefined) {
			note.content = content;
		}

		await note.save();
		return res.json(note);
	} catch (error) {
		return res.status(500).json({ error: 'Failed to update note' });
	}
});

// Move an active note to the archive.
app.patch('/notes/:id/archive', auth, async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid note ID' });
  }

  try {
    const note = await Notes.findOne({
      _id: id,
      userId: req.userId,
      archived: false
    });

    if (!note) {
      return res.status(404).json({ error: 'Note not found' });
    }

    note.archived = true;
    note.timeArchived = new Date();

    await note.save();
    return res.json(note);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to archive note' });
  }
});

// Restore an archived note back to active notes.
app.patch('/notes/:id/restore', auth, async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid note ID' });
  }

  try {
    const note = await Notes.findOne({
      _id: id,
      userId: req.userId,
      archived: true
    });

    if (!note) {
      return res.status(404).json({ error: 'Archived note not found' });
    }

    note.archived = false;
    note.timeArchived = null;

    await note.save();
    return res.json(note);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to restore note' });
  }
});


mongoose.connect(process.env.MONGODB_URI)
	.then(() => {
		app.listen(port, () => {
			console.log(`Server listening on port ${port}`);
		});
	})
	.catch((error) => {
		console.error('Failed to connect to MongoDB:', error);
		process.exit(1);
	});
