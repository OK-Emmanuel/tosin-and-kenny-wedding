const { pool, setupDB } = require('./db');

module.exports = async function handler(req, res) {
    try {
        await setupDB();
        
        if (req.method === 'POST') {
            await pool.query('DELETE FROM guests');
            return res.status(200).json({ success: true });
        }
        
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
