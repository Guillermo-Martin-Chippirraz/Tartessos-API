const jwt = require('jsonwebtoken');

module.exports = function auth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).send({ error: 'Token no proporcionado' });
    }

    const token = authHeader.split(' ')[1];
    try{
        const payload = jwt.verify(token, process.env.JWT_SECRET || 'default');
        req.user = {
            id_usuario: payload.id_usuario,
            email: payload.email,
            nombre_usuario: payload.nombre_usuario
        };
        next();
    }catch (err){
        if (err.name === 'TokenExpiredError') {
            return res.status(401).send({ error: 'Token expirado'});
        }
        return res.status(401).send({ error: 'Token inválido' });
    }
};