const express = require('express');
const { get_all_restaurants } = require('../controllers/adminControllers');
const verifyJWT = require('../middlewares/verifyJWT');
const { verify } = require('crypto');
const route = express.Router();

route.get('/restaurants', verifyJWT, get_all_restaurants)

module.exports = route;