const express = require('express');
const { Register, login, logout } = require('../controllers/authControllers');
const verifyJWT = require('../middlewares/verifyJWT');
const route = express.Router();


route.post('/register', Register)
route.get('/login', login)
//route.get('/profile', verifyJWT,loginProfile)
route.post('/logout', verifyJWT, logout)

module.exports = route;