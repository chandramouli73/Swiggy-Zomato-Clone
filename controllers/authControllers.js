const conn = require('../database')
const bcrypt = require('bcrypt')
const { text } = require('express')
const jwt = require('jsonwebtoken')
require('dotenv').config()
const nodemailer = require('nodemailer')
const path = require('path')

const Register = async (req,res)=>{
    const name = req.body.name;
    const password = req.body.password;
    const email = req.body.email;
    const role_id = req.body.role_id;
    if (!name || !password || !email || !role_id){
        return res.status(400).send("name,password, email and role_id are required")
    }
    try {
        const hashed = await bcrypt.hash(password, 10);
        
        const query = 'insert into users (name, password, email, role_id, updated_at, status) values ($1,$2,$3,$4,CURRENT_TIMESTAMP,$5) RETURNING *';
        const result2 = await conn.query(query, [name, hashed, email, role_id, 'inactive']);

        console.log("Sucessfully registered")
        res.status(201).json({ user: result2.rows[0]});
    }
    catch(err) {
        console.error("Error in Registration", err);
        res.status(500).send("cannot access database");
    }
}

const login = async (req,res)=>{
    const {email, password} = req.body;
    if (!email || !password){
        res.status(401).send("name and password are required")
    }

    const query = 'select * from users where email = $1';
    const result = await conn.query(query, [email])
    if (result.rowCount === 0){
        res.status(400).send("user not found")
    }
    const users = result.rows[0]

    const match = await bcrypt.compare(password,users.password)
    if(match){
        //create JWTs
        const accessToken = jwt.sign(
            {email: users.email},
            process.env.ACCESS_TOKEN_SECRET,
            {expiresIn: '4h'}
        );
        
        const status_update_query = 'update users set status = $1 where email = $2 RETURNING *'
        const status_update = await conn.query(status_update_query, ['active',email])
        const update_validtoken_query = 'insert into validtokens (tokens, updated_at) values ($1, CURRENT_TIMESTAMP)'
        const update_validtoken = await conn.query(update_validtoken_query, [accessToken])
        res.status(201).send([accessToken ,status_update.rows[0]]); 
    }
    else{
        res.status(401).send("enter correct password")
    }
}

const logout = async (req, res) => {
    const authHeader = req.headers.authorization;
    const { email, password, message } = req.body;

    if (!authHeader) {
        return res.status(400).send("Authorization token is required");
    }
    if (!email || !password) {
        return res.status(400).send("Email and password are required");
    }

    try {
        const query = 'SELECT * FROM users WHERE email = $1';
        const result = await conn.query(query, [email]);

        if (result.rowCount === 0) {
            return res.status(404).send("User not found");
        }

        const user = result.rows[0];

        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            return res.status(401).send("Invalid credentials");
        }

        const token = authHeader.split(' ')[1]; // Get token after "Bearer "
        const deleteTokenQuery = 'DELETE FROM validtokens WHERE tokens = $1';
        await conn.query(deleteTokenQuery, [token]);

        const statusUpdateQuery = 'UPDATE users SET status = $1 WHERE email = $2';
        await conn.query(statusUpdateQuery, ['inactive', email]);

        res.status(200).send("Logged out successfully and token expired");
    } catch (err) {
        console.error(err);
        res.status(500).send("Server error");
    }
};

module.exports = {Register, login, logout}