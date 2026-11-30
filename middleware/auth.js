const jwt = require('jsonwebtoken');

module.exports = function auth(req, res, next) {
	const authorization = req.headers.authorization;

	if (!authorization || !authorization.startsWith('Bearer ')) {
		return res.status(401).json({ error: 'Authentication required' });
	}

	const token = authorization.slice(7);
	if (!token) {
		return res.status(401).json({ error: 'Authentication required' });
	}

	try {
		const verifiedToken = jwt.verify(token, process.env.JWT_SECRET);
		if (!verifiedToken.id) {
			return res.status(401).json({ error: 'Authentication required' });
		}
		req.userId = verifiedToken.id;
		return next();
	} catch (error) {
		return res.status(401).json({ error: 'Authentication required' });
	}
};
