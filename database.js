const {Client} = require('pg');
require('dotenv').config()

const conn= new Client({
    port: process.env.DB_port,
    database: process.env.DB_name,
    password: process.env.DB_password,
    user: process.env.DB_user,
    host: process.env.DB_host
})

conn.connect()
    .then(()=>{ console.log('Database connected successfully')})
    .catch(err =>{ console.log('Error in connecting Database')})

module.exports = conn;