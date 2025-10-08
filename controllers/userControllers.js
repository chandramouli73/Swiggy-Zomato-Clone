const conn = require('../database');

const View_menu = async (req,res)=>{
    const jwt_query = 'select R.role_name from roles as R join users as U on R.id = U.role_id where U.email = $1';
    const result_for_role = await conn.query(jwt_query, [req.user.email])
    if (result_for_role.rows[0].role_name.toLowerCase() === 'user'){
        const id = req.params.id
        const get_status_query = 'select status, message, offer from restaurants where id = $1'
        const get_status =await conn.query(get_status_query, [id]);
        if (!get_status.rows.length) {
            return res.status(404).send("Restaurant not found");
        }
        if (get_status.rows[0].status === 'active'){
            try{
                const view_menu_query = 'select name, price, isavailable, avg_rating, ratings_count from menuitems where restaurant_id = $1';
                const result =await conn.query(view_menu_query, [id]);
                res.json({status:get_status.rows[0].message, Offer:`${get_status.rows[0].offer}% Off`, List_of_Items: result.rows})
            }
            catch(err){
                console.error("Database error:", err);
                res.status(500).send('Error Fetching items');           
            }
        }
        else{
            res.status(201).send(get_status.rows[0].message)
        }
    }
    else{
        res.Status(401).send('Only User can fetch items')
    }
}

const place_orders = async (req, res) => {
    const jwt_query = 'SELECT R.role_name, U.name, U.id FROM roles AS R JOIN users AS U ON R.id = U.role_id WHERE U.email = $1';

    const result_for_role = await conn.query(jwt_query, [req.user.email]);

    if (!result_for_role.rows[0] || result_for_role.rows[0].role_name.toLowerCase() !== 'user') {
        return res.status(401).send('Only User can place orders');
    }

    try {
        await conn.query('BEGIN');

        const { restaurant_id, items } = req.body;
        let total_amount = 0;
        //item available checking and make changes in quantity
        for (const item of items) {
            const get_quantity_query = 'SELECT quantity FROM menuitems WHERE name = $1 AND restaurant_id = $2';
            const get_quantity = await conn.query(get_quantity_query, [item.item_name, restaurant_id]);

            if (get_quantity.rowCount === 0) {
                await conn.query('ROLLBACK');
                return res.status(404).send(`Item ${item.item_name} not found in restaurant ${restaurant_id}`);
            }

            const available_qty = get_quantity.rows[0].quantity;

            if (available_qty >= item.quantity) {
                const change_qty_query = 'UPDATE menuitems SET quantity = quantity - $1 WHERE restaurant_id = $2 AND name = $3 RETURNING quantity';
                const change_qty = await conn.query(change_qty_query, [item.quantity, restaurant_id, item.item_name]);

                if (change_qty.rows[0].quantity === 0) {
                    const update_isavailable_query = 'UPDATE menuitems SET isavailable = $1 WHERE restaurant_id = $2 AND name = $3';
                    await conn.query(update_isavailable_query, [false, restaurant_id, item.item_name]);
                }

                const get_price_query = 'SELECT price FROM menuitems WHERE restaurant_id = $1 AND name = $2';
                const get_price = await conn.query(get_price_query, [restaurant_id, item.item_name]);

                const price = get_price.rows[0].price * item.quantity;
                total_amount += price;
            } else {
                await conn.query('ROLLBACK');
                return res.status(400).send(`Item ${item.item_name} required quantity is not available`);
            }
        }

        // calculating cost and updating total_price in the orders 
        const rest_offer_query = 'select offer1,min_amountforoffer1, offer2, min_amountforoffer2 from restaurants where id = $1'
        const rest_offer = await conn.query(rest_offer_query, [restaurant_id])
        let food_cost = 0
        if(total_amount > rest_offer.rows[0].min_amountforoffer1 && total_amount < rest_offer.rows[0].min_amountforoffer2){
            
            food_cost = (total_amount * (100 - rest_offer.rows[0].offer1)/100)
            const actual_food_cost = total_amount
            const Food_GST =(food_cost * 0.05) 
            const delivery_charges = 30
            const Delivery_GST = (delivery_charges * 0.18)
            total_amount = food_cost + Food_GST + delivery_charges + Delivery_GST
            const order_query = 'INSERT INTO orders (customer_id, restaurant_id, total_amount, order_time, status) VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4) RETURNING id, total_amount, status';
            const order_result = await conn.query(order_query, [result_for_role.rows[0].id, restaurant_id, total_amount, "Order Placed"]);

            const order_id = order_result.rows[0].id;

            for (const item of items) {
                const get_item_id_query = 'SELECT id, price FROM menuitems WHERE name = $1 AND restaurant_id = $2';
                const get_item_result = await conn.query(get_item_id_query, [item.item_name, restaurant_id]);

                const item_id = get_item_result.rows[0].id;
                const unit_price = get_item_result.rows[0].price;

                const insert_order_item_query = 'INSERT INTO orderitems (order_id, menu_item_id, qty, price) VALUES ($1, $2, $3, $4)';
                await conn.query(insert_order_item_query, [order_id, item_id, item.quantity, (unit_price*item.quantity) * (100 - rest_offer.rows[0].offer1)/100]);
            }
        }
        else if(total_amount > rest_offer.rows[0].min_amountforoffer2){

            food_cost = (total_amount * (100 - rest_offer.rows[0].offer2)/100)

            const actual_food_cost = total_amount
            const Food_GST =(food_cost * 0.05) 
            const delivery_charges = 30
            const Delivery_GST = (delivery_charges * 0.18)
            total_amount = food_cost + Food_GST + delivery_charges + Delivery_GST

            const order_query = 'INSERT INTO orders (customer_id, restaurant_id, total_amount, order_time, status) VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4) RETURNING id, total_amount, status';
            const order_result = await conn.query(order_query, [result_for_role.rows[0].id, restaurant_id, total_amount, "Order Placed"]);

            const order_id = order_result.rows[0].id;

            for (const item of items) {
                const get_item_id_query = 'SELECT id, price FROM menuitems WHERE name = $1 AND restaurant_id = $2';
                const get_item_result = await conn.query(get_item_id_query, [item.item_name, restaurant_id]);

                const item_id = get_item_result.rows[0].id;
                const unit_price = get_item_result.rows[0].price;

                const insert_order_item_query = 'INSERT INTO orderitems (order_id, menu_item_id, qty, price) VALUES ($1, $2, $3, $4)';
                await conn.query(insert_order_item_query, [order_id, item_id, item.quantity, (unit_price*item.quantity) * (100 - rest_offer.rows[0].offer2)/100]);
            }
        }
        else{
            food_cost = total_amount
            const actual_food_cost = total_amount
            const Food_GST =(food_cost * 0.05) 
            const delivery_charges = 30
            const Delivery_GST = (delivery_charges * 0.18)
            total_amount = food_cost + Food_GST + delivery_charges + Delivery_GST

            const order_query = 'INSERT INTO orders (customer_id, restaurant_id, total_amount, order_time, status) VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4) RETURNING id, total_amount, status';
            const order_result = await conn.query(order_query, [result_for_role.rows[0].id, restaurant_id, total_amount, "Order Placed"]);

            const order_id = order_result.rows[0].id;

            for (const item of items) {
                const get_item_id_query = 'SELECT id, price FROM menuitems WHERE name = $1 AND restaurant_id = $2';
                const get_item_result = await conn.query(get_item_id_query, [item.item_name, restaurant_id]);

                const item_id = get_item_result.rows[0].id;
                const unit_price = get_item_result.rows[0].price;

                const insert_order_item_query = 'INSERT INTO orderitems (order_id, menu_item_id, qty, price) VALUES ($1, $2, $3, $4)';
                await conn.query(insert_order_item_query, [order_id, item_id, item.quantity, unit_price*item.quantity]);
            }

        }

        await conn.query('COMMIT');
        res.status(201).json({
        order: order_result.rows[0],
        BILL:[
            `Actual_item_cost: ${actual_food_cost}`,
            `Offer_amount: -${actual_food_cost - food_cost}`,
            '---------------------------------',
            `Food_charges: ${food_cost}`,
            `food_GST: ${Food_GST }`,
            `Delivery_charges: ${delivery_charges }`,
            `Delivery_GST: ${Delivery_GST}`,
            '----------------------------------',
            `Total_bill: ${total_amount }`
            ]
        });
    } catch (err) {
        await conn.query('ROLLBACK');
        console.error("Database error:", err);
        res.status(500).send('Error placing order');
    }
};

const order_details = async (req,res)=>{
    const jwt_query = 'select R.role_name, U.name, U.id from roles as R join users as U on R.id = U.role_id where U.email = $1';
    const result_for_role = await conn.query(jwt_query, [req.user.email])
    if (result_for_role.rows[0].role_name.toLowerCase() === 'user'){
        try{
            const id = req.params.id;
            const get_order_details_query = 'select * from orders where id = $1'
            const get_order_details = await conn.query(get_order_details_query, [id])
            res.json(get_order_details.rows)
        }
        catch(err){
            console.error("Database error:", err);
            res.status(500).send('Error fetching order details');  
        }
    }
    else{
        res.Status(401).send('Only User can fetch items')
    }

}

const rating = async (req, res) => {
    const jwt_query = 'select R.role_name, U.name, U.id from roles as R join users as U on R.id = U.role_id where U.email = $1';
    const result_for_role = await conn.query(jwt_query, [req.user.email]);
    if (result_for_role.rows[0].role_name.toLowerCase() === 'user') {
        try {
            await conn.query('BEGIN');
            const data = req.body;
            if (!data.restaurant_id || !data.order_id || !data.item_rating || !data.comment){
                return res.status(400).send("Please enter restaurant_id, Order_id, Item_rating and comment")
            }

            // updating all null values with 0 using new column names
            await conn.query(`UPDATE restaurants SET avg_rating = COALESCE(avg_rating, 0), ratings_count = COALESCE(ratings_count, 0)`);
            await conn.query(`UPDATE menuitems SET avg_rating = COALESCE(avg_rating, 0), ratings_count = COALESCE(ratings_count, 0)`);
            await conn.query(`UPDATE orderitems SET rating = COALESCE(rating, 0)`);
            await conn.query(`UPDATE orders SET avg_rating = COALESCE(avg_rating, 0), ratings_count = COALESCE(ratings_count, 0)`);

            for (const item in data.item_rating) {
                // Inserting ratings in orderitems (with renamed column)
                const get_item_id_query = 'SELECT id FROM menuitems WHERE name = $1 AND restaurant_id = $2';
                const get_item_result = await conn.query(get_item_id_query, [item, data.restaurant_id]);
                if(!get_item_result){
                    return res.status(400).send(`Item ${item} not present, please enter correct item name or correct restaurant id`)
                }
                else{
                    const get_item_rating_query1 = 'SELECT ratings_count FROM menuitems WHERE restaurant_id = $1 AND name = $2';
                    const get_item_rating1 = await conn.query(get_item_rating_query1, [data.restaurant_id, item]);

                    const post_item_rating_query = 'UPDATE orderitems SET rating = $1 WHERE menu_item_id = $2 AND order_id = $3 RETURNING *';
                    await conn.query(post_item_rating_query, [data.item_rating[item], get_item_result.rows[0].id, data.order_id]);

                    // Update ratings of items in menuitems
                    const get_item_rating_query = 'SELECT avg_rating, ratings_count FROM menuitems WHERE restaurant_id = $1 AND name = $2';
                    const get_item_rating = await conn.query(get_item_rating_query, [data.restaurant_id, item]);

                    const new_avg_rating = (get_item_rating.rows[0].avg_rating * get_item_rating.rows[0].ratings_count + data.item_rating[item]) / (get_item_rating.rows[0].ratings_count + 1);

                    const update_menu_item_rating_query = 'UPDATE menuitems SET avg_rating = $1, ratings_count = ratings_count + 1 WHERE restaurant_id = $2 AND name = $3';
                    await conn.query(update_menu_item_rating_query, [new_avg_rating, data.restaurant_id, item]);
                }
            }

            // Inserting rating into orders
            const rating_sum_query = 'SELECT SUM(rating) AS rating_sum, COUNT(price) AS count_items FROM orderitems GROUP BY order_id HAVING order_id = $1';
            const rating_sum = await conn.query(rating_sum_query, [data.order_id]);

            const select_total_ratings_query = 'SELECT ratings_count FROM orders WHERE id = $1';
            const select_total_ratings = await conn.query(select_total_ratings_query, [data.order_id]);

            const new_order_avg_rating = rating_sum.rows[0].rating_sum / rating_sum.rows[0].count_items;
            const new_order_ratings_count = select_total_ratings.rows[0].ratings_count + 1;

            const post_order_rating_query = 'UPDATE orders SET avg_rating = $1, ratings_count = $2, comments =$3 WHERE id = $4 RETURNING *';
            await conn.query(post_order_rating_query, [new_order_avg_rating, new_order_ratings_count,data.comments, data.order_id]);

            // Updating overall restaurant rating
            const get_sum_ratingfromOrders_query = 'SELECT SUM(avg_rating) AS total_ratings_sum, COUNT(id) AS rating_count FROM orders where ratings_count > 0 GROUP BY restaurant_id HAVING restaurant_id = $1';
            const get_sum_ratingfromOrders = await conn.query(get_sum_ratingfromOrders_query, [data.restaurant_id]);

            const get_restaurant_rating_query = 'SELECT avg_rating, ratings_count FROM restaurants WHERE id = $1';
            const get_restaurant_rating = await conn.query(get_restaurant_rating_query, [data.restaurant_id]);

            const new_restaurant_avg_rating = (get_sum_ratingfromOrders.rows[0].total_ratings_sum / get_sum_ratingfromOrders.rows[0].rating_count);
            const new_restaurant_ratings_count = get_sum_ratingfromOrders.rows[0].rating_count;

            const new_comment = `${result_for_role.rows[0].name}: ${data.comment}`;
            const update_restaurant_rating_query = 'UPDATE restaurants SET avg_rating = $1, ratings_count = $2 WHERE id = $3 RETURNING *';
            await conn.query(update_restaurant_rating_query, [new_restaurant_avg_rating, new_restaurant_ratings_count, data.restaurant_id]);

            await conn.query('COMMIT');
            res.status(200).send('Rating updated successfully');
        } catch (err) {
            await conn.query('ROLLBACK');
            console.error("Database error:", err);
            res.status(500).send('Error inserting rating details');
        }
    } else {
        res.status(401).send('Only User can fetch items');
    }
};


const history = async (req,res)=>{
        try{
            const id = req.params.id;
            const get_order_details_query = 'select * from orders where customer_id = $1'
            const get_order_details = await conn.query(get_order_details_query, [id])
            res.json(get_order_details.rows)
        }
        catch(err){
            console.error("Database error:", err);
            res.status(500).send('Error fetching order details');  
        }

}

module.exports = {View_menu, place_orders, order_details,rating,history}