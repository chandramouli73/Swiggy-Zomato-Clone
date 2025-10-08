const { get } = require('http');
const conn = require('../database');
const { param } = require('../Routers/authRoutes');
const token_checking = require('./tokencheckController');

const add_restaurant = async (req, res)=>{
    const checking_token = token_checking()
    console.log(checking_token)

    const jwt_query = 'select R.role_name,U.id  from roles as R join users as U on R.id = U.role_id where U.email = $1';
    const result_for_role = await conn.query(jwt_query, [req.user.email]);

    if (!result_for_role.rows[0]) {
        return res.status(403).send('Unauthorized: Owner not found');
    }
    if (result_for_role.rows[0].role_name.toLowerCase() === 'owner'){
        const data = req.body;
        if (!data.name || !data.location || !data.cuisine) {
            return res.status(400).send('name, location and cuisine are required!');
        }

        try{
            const add_restaurant_query = 'insert into restaurants (name, location, cuisine, customer_id, avg_rating, ratings_count, status, message) values ($1, $2, $3, $4, 0.00, 0,$5, $6) RETURNING *';
            const result = await conn.query(add_restaurant_query, [data.name, data.location, data.cuisine, result_for_role.rows[0].id, "inactive","Restaurant currently closed" ]);
            return res.send('Restaurant Inserted Successfully')
        }
        catch(err){
            console.error("Database insert error:", err);
            res.status(500).send('Error inserting Restaurant');
        }
    }
    else{
        res.status(401).send('Only Owners can add Restaurants')
    }
}

const  Add_menu_items = async(req,res)=>{
    const jwt_query = 'select R.role_name, U.id, U.name, U.status from roles as R join users as U on R.id = U.role_id where U.email = $1';
    const result_for_role = await conn.query(jwt_query, [req.user.email]);
    const items = req.body.items;
    const id = req.params.id //Restaurant Id
        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).send("Invalid or empty 'items' array.");
        }
        const check_query = 'select customer_id from restaurants where id = $1'
        const result1 = await conn.query(check_query,[id])
        if (result1.rows[0].customer_id === result_for_role.rows[0].id && result_for_role.rows[0].status === 'active'){
            try{
                const Add_menu_query = 'insert into menuitems (restaurant_id, name, price, isavailable, quantity, avg_rating, ratings_count) values ($1, $2, $3, $4, $5, 0.00, 0)'
                for (const item of items){
                    const isAvailableBool = item.isavailable === 'True' || item.isavailable === true;
                    const result = await conn.query(Add_menu_query, [ id, item.name, item.price,isAvailableBool, item.quantity])
                }
                res.send('items added successfully')
            }
            catch(err){
                console.error("Database insert error:", err);
                res.status(500).send('Error inserting items');
            }
        }
        else{
            res.status(400).send(`Enter valid Restaurant Id in the URL which is under ${result_for_role.rows[0].name} or status is inactive`)
    }
}

const update_statusOfRestaurant = async(req,res)=>{
    const auth = req.headers.authorization;
    if (!auth) {
        return res.status(401).send('Token required');
    }
    const token = auth.split(' ')[1];
    const isValid = await token_checking(token);

    if (!isValid) {
        return res.status(401).send('Invalid or expired token');
    }
    const jwt_query = 'select R.role_name, U.id, U.name, U.status from roles as R join users as U on R.id = U.role_id where U.email = $1';
    const result_for_role = await conn.query(jwt_query, [req.user.email]);
    const {status, message} = req.body;
    const id = req.params.id //Restaurant Id
        const get_customerId_query = 'select customer_id from restaurants where id = $1'
        const result1 = await conn.query(get_customerId_query,[id])
        if (!result1.rows[0].customer_id){
            return res.status(200).send("Please enter valid Restaurant Id")
        }
        if (result1.rows[0].customer_id === result_for_role.rows[0].id && result_for_role.rows[0].status === 'active'){
            try{
                const update_status_query = 'update restaurants set status = $1, message = $2 where id = $3'
                const result = await conn.query(update_status_query, [status, message, id ])
                
                res.send('Status updated successfully')
            }
            catch(err){
                console.error("Database updation error:", err);
                res.status(500).send('Error updating status and message');
            }
        }
        else{
            res.status(400).send(`Enter valid Restaurant Id in the URL which is under ${result_for_role.rows[0].name} or status is inactive `)
    }
}

const Update_the_quantity = async(req,res)=>{
    const jwt_query = 'select R.role_name, U.id, U.name, U.status from roles as R join users as U on R.id = U.role_id where U.email = $1';
    const result_for_user = await conn.query(jwt_query, [req.user.email]);
    const itemArray = req.body.items;
    const id = req.params.id //Restaurant Id

    if (!Array.isArray(itemArray) || itemArray.length === 0) {
      return res.status(400).send("Invalid or empty 'items' array.");
    }

    const get_customerId_query = 'select customer_id from restaurants where id = $1'
    const result1 = await conn.query(get_customerId_query,[id])
    if (!result1.rows[0].customer_id){
        return res.status(200).send("Please enter valid Restaurant Id")
    }
    if (result1.rows[0].customer_id === result_for_user.rows[0].id && result_for_user.rows[0].status === 'active'){
        try{
            await conn.query('BEGIN');
            for (const user of itemArray) {
                let count = 0;
                let str = "";
                const update_items = [];
                const view_menu_query = 'select quantity from menuitems where restaurant_id = $1 and name = $2';
                const result =await conn.query(view_menu_query, [id, user.name]);
                console.log(user)
                for (const key in user) {
                    if (user[key] !== undefined && key !== 'name' && key === 'isavailable'){
                        let value = user[key];
                        if (key === 'isavailable') {
                            value = value === 'True' || value === true;
                        }
                        count++;
                        update_items.push(value);
                        str += `${key} = $${count}, `;     
                    }
                    if (user[key] !== undefined && key !== 'name' && key !== 'isavailable') { // Exclude the item name key from SET fields
                        let value = user[key];
                        if (key === 'isavailable') {
                            value = value === 'True' || value === true;
                        }
                        count++;
                        update_items.push(value);
                        str += `${key} = ${result.rows[0].quantity} + $${count}, `;
                    }
                    
                }
                console.log([str, update_items])
                str = str.slice(0, -2);
                update_items.push(user.name);
                update_items.push(id);

                const query = `UPDATE menuitems SET ${str} WHERE name = $${count + 1} AND restaurant_id = $${count + 2} RETURNING *`;
                await conn.query(query, update_items);
            }
            await conn.query('COMMIT');
            res.send("Items updated successfully");
        }
        catch(err){
            await conn.query('ROLLBACK')
            console.error("Database updation error:", err);
            res.status(500).send('Error updating items or enter valid items if not entered');
        }
    }
    else{
        res.status(400).send(`Enter valid Restaurant Id in the URL which is under ${result_for_user.rows[0].name} or status is inactive `) 
    }
}

const update_offer = async(req, res)=>{
    const jwt_query = 'select R.role_name, U.id, U.name, U.status from roles as R join users as U on R.id = U.role_id where U.email = $1';
    const result_for_user = await conn.query(jwt_query, [req.user.email]);
    const offers = req.body;
    const id = req.params.id //Restaurant Id

    const get_customerId_query = 'select customer_id from restaurants where id = $1'
    const result1 = await conn.query(get_customerId_query,[id])
    if (!result1.rows[0].customer_id){
        return res.status(200).send("Please enter valid Restaurant Id")
    }
    if (result1.rows[0].customer_id === result_for_user.rows[0].id && result_for_user.rows[0].status === 'active'){
        try{
            const update_offer_query = `update restaurants set offer1 = $1, min_amountforoffer1 = $2,
            offer2 =$3, min_amountforoffer2 = $4 where id = $5 RETURNING *`
            const updating_offers = await conn.query(update_offer_query, [offers.offer1, offers.min_amount1, offers.offer2, offers.min_amount2, id])

            res.send("Offers Updated Successfully")
        }
        catch(err){
            console.error("Database updation error:", err);
            res.status(500).send('Error updating items or enter valid offers if not entered');
        }
    }
    else{
        res.status(400).send(`Enter valid Restaurant Id in the URL which is under ${result_for_user.rows[0].name} or status is inactive `) 
    }
}
module.exports = {add_restaurant, Add_menu_items, update_statusOfRestaurant, Update_the_quantity, update_offer}