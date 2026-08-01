const handler = require('./api/guests.js');

async function test() {
    const req = { method: 'GET' };
    const res = {
        status: function(code) {
            console.log("Status:", code);
            return this;
        },
        json: function(data) {
            console.log("Data returned. Length:", data ? data.length : 0);
            if (data && data.length > 0) {
                console.log("First item:", data[0]);
            } else if (data && data.error) {
                console.log("Error:", data.error);
            }
            process.exit();
        },
        setHeader: function() { return this; },
        end: function() { process.exit(); }
    };
    try {
        await handler(req, res);
    } catch (e) {
        console.error("Caught error:", e);
    }
}
test();
