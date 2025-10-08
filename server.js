const express = require('express');
const { route } = require('./Routers/authRoutes');
const cleanupExpiredTokens = require('./cronJobs/cleanupTokens');
const app = express()
require('dotenv').config();
PORT = process.env.PORT;

app.use(express.json());

app.use('/', require('./Routers/authRoutes'))
app.use('/', require('./Routers/adminRoutes'))
app.use('/',require('./Routers/userRoutes'))
app.use('/', require('./Routers/ownerRoutes'))

// Start cron job
cleanupExpiredTokens();

app.listen(PORT, (req,res)=>{
    console.log(`Server is running on PORT: ${PORT}`)
})