const conn = require('../database');

const token_checking = async (token) => {
    const token_check_query = 'select * from validtokens where tokens = $1'; // Note: your table column name is tokens, not token
    const token_check = await conn.query(token_check_query, [token]);
    return token_check.rowCount > 0;
}

module.exports = token_checking
