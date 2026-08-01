const Papa = require('papaparse');
const fs = require('fs');
const path = require('path');

const csvPath = path.join(__dirname, 'wedding-guests.csv');
let fileContent = fs.readFileSync(csvPath, 'utf8');

const lines = fileContent.split(/\r?\n/);
let startIndex = 0;
for (let i = 0; i < lines.length; i++) {
    if (lines[i].toLowerCase().includes('s/n') && lines[i].toLowerCase().includes('names')) {
        startIndex = i;
        break;
    }
}
fileContent = lines.slice(startIndex).join('\n');

const parsed = Papa.parse(fileContent, {
    header: true,
    skipEmptyLines: true
});

let validCount = 0;
for (let i = 0; i < parsed.data.length; i++) {
    const row = parsed.data[i];
    const getVal = (keyStr) => {
        const key = Object.keys(row).find(k => k.trim().toLowerCase() === keyStr.toLowerCase());
        return key ? row[key] : '';
    };
    let fullName = getVal('names') || getVal('name');
    if (fullName) {
        validCount++;
    }
}

console.log("Valid names:", validCount);
