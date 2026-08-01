const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://neondb_owner:npg_JVYLKl7qi5Er@ep-shiny-feather-axwpi6po-pooler.c-4.us-east-2.aws.neon.tech/neondb?sslmode=require',
    ssl: {
        rejectUnauthorized: false
    }
});

async function setupDB() {
    const query = `
        CREATE TABLE IF NOT EXISTS guests (
            id SERIAL PRIMARY KEY,
            guest_id VARCHAR(50) UNIQUE NOT NULL,
            first_name VARCHAR(255),
            last_name VARCHAR(255),
            full_name VARCHAR(255),
            search_string VARCHAR(255),
            table_name VARCHAR(255),
            is_checked_in BOOLEAN DEFAULT FALSE,
            check_in_time TIMESTAMP
        );
    `;
    await pool.query(query);
}

module.exports = { pool, setupDB };
