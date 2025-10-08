const express = require('express');
const { View_menu, place_orders, order_details, history, rating } = require('../controllers/userControllers');
const verifyJWT = require('../middlewares/verifyJWT');
const { verify } = require('jsonwebtoken');
const route = express.Router();

route.get('/restaurants/:id/menu',verifyJWT,View_menu)
route.post('/order', verifyJWT, place_orders)
route.get('/orders/:id', verifyJWT, order_details)
route.get('/history/:id', history)
route.put('/rating', verifyJWT,rating)

module.exports = route;