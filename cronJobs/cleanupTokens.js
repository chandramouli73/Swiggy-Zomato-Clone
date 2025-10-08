const conn = require('../database');
const cron = require('node-cron');

// This job runs every hour and deletes tokens older than 4 hours
const cleanupExpiredTokens = () => {
    cron.schedule('0 * * * *', async () => {
        console.log("Running token cleanup job...");

        const deleteQuery = `
            DELETE FROM validtokens
            WHERE updated_at < NOW() - INTERVAL '4 hours'
        `;

        try {
            const result = await conn.query(deleteQuery);
            console.log(`Deleted ${result.rowCount} expired tokens.`);
        } catch (err) {
            console.error("Error cleaning up expired tokens:", err);
        }
    });
};

module.exports = cleanupExpiredTokens;
