const jwt = require('jsonwebtoken');
require('dotenv').config()

const verifyJWT = (req,res,next)=>{
    const auth = req.headers.authorization;
    if(!auth){
        return res.status(401).send('Token required')
    }
    const token = auth.split(' ')[1];
    jwt.verify(
        token,
        process.env.ACCESS_TOKEN_SECRET,
        (err, user)=>{
            if (err) {return res.status(401).send('Invalid Token || Unauthorized');} //invalid token
            req.user = user
            next();
        }
    )
}

module.exports= verifyJWT;