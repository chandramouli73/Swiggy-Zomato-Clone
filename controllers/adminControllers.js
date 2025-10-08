const { get } = require('http');
const conn = require('../database');
const { param } = require('../Routers/authRoutes');

const get_all_restaurants = async (req, res) =>{
    const jwt_query = 'select R.role_name from roles as R join users as U on R.id = U.role_id where U.email = $1';
    const result_for_role = await conn.query(jwt_query, [req.user.email]);

    if (!result_for_role.rows[0]) {
        return res.status(403).send('Unauthorized: User role not found');
    }
    if (result_for_role.rows[0].role_name.toLowerCase() === 'admin'){
        try{
            const get_all_restaurants_query = 'select * from restaurants';
            const result = await conn.query(get_all_restaurants_query)

            console.log('Get all the Restaurant details')
            res.json(result.rows)
        }
        catch(err){
            console.log("Error in Fetching Restaurant Details")
            res.status(500).send('Error in Fetching Data')
        }
    }
    else{
        res.status(401).send('Only Admin can add Restaurants')
    }
}


module.exports = {get_all_restaurants}