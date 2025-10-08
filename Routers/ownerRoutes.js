const express = require('express');
const verifyJWT = require('../middlewares/verifyJWT');
const { verify } = require('crypto');
const { add_restaurant, update_statusOfRestaurant, Add_menu_items, Update_the_quantity, update_offer } = require('../controllers/ownerControllers');
const route = express.Router();

route.post('/restaurants', verifyJWT,add_restaurant)
route.put('/restaurants/updatestatus/:id', verifyJWT, update_statusOfRestaurant)
route.post('/restaurants/:id/menu', verifyJWT, Add_menu_items)
route.put('/restaurants/:id/menu', verifyJWT, Update_the_quantity)
route.put('/restaurants/updateoffers/:id', verifyJWT, update_offer)

module.exports = route