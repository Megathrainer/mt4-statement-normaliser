const fs = require('fs');
const config = require('./config.json');

const parseNumber = (number) => parseFloat(parseFloat(number).toFixed(2));

let broker = '';
let account = '';
let accountName = '';

const txns = [];

let partialMatching = false;
let partialMatchingStr = '';

fs.readFileSync(`${config.input_file}.html`, 'utf8').split(/\r?\n/).forEach((line, index) => {
    const brokerRegex = /<div style="font: 20pt Times New Roman"><b>(.*)<\/b><\/div>/;
    const accountRegex = /<td colspan=2><b>Account: (.*)<\/b><\/td>/;
    const accountNameRegex = /<td colspan=5><b>Name: (.*)<\/b><\/td>/;

    const txnsRegex = /<tr (.*)><td title="(.*)">(.*)<\/td><td class=msdate nowrap>(.*)<\/td><td>(.*)<\/td><td class=mspt>(.*)<\/td><td>(.*)<\/td><td style="mso-number-format:0\\.0+;">(.*)<\/td><td style="mso-number-format:0\\.0+;">(.*)<\/td><td style="mso-number-format:0\\.0+;">(.*)<\/td><td class=msdate nowrap>(.*)<\/td><td style="mso-number-format:0\\.0+;">(.*)<\/td><td class=mspt>(.*)<\/td><td class=mspt>(.*)<\/td><td class=mspt>(.*)<\/td><td class=mspt>(.*)<\/td><\/tr>/;

    const txnsPartialStartRegex = /^<tr (.*)align=right>$/;
    const txnsPartialEndRegex = /<\/tr>/;

    if (brokerRegex.test(line)) broker = line.match(brokerRegex)[1];
    if (accountRegex.test(line)) account = line.match(accountRegex)[1];
    if (accountNameRegex.test(line)) accountName = line.match(accountNameRegex)[1];

    // start partial
    if (txnsPartialStartRegex.test(line)) {
        console.log('IN');
        partialMatching = true;
        partialMatchingStr += line;
        return;
    }

    // add to partial
    if (partialMatching && !txnsPartialEndRegex.test(line)) {
        partialMatchingStr += line;
        console.log(index, 'adding to partial');
        return;
    }

    // end partial
    if (partialMatching) {
        line = partialMatchingStr + '</tr>';
        partialMatchingStr = '';
        console.log('partial has ended', line)
        partialMatching = false;
    }

    const txnMatch = line.match(txnsRegex)?.slice(3);
    if (!txnMatch) return;

    console.log('JP', index, line)

    const closeTime = txnMatch[8];
    if (closeTime == '&nbsp;') return;

    let txn = {
        ticket: txnMatch[0],
        openTime: txnMatch[1],
        type: txnMatch[2],
        lots: config.volume,
        symbol: config.use_custom_name ? config.custom_name : txnMatch[4],
        openPrice: parseNumber(txnMatch[5]),
        sl: parseNumber(txnMatch[6]),
        tp: parseNumber(txnMatch[7]),
        closeTime,
        closePrice: parseNumber(txnMatch[9]),
        commission: parseNumber(txnMatch[10]),
        taxes: parseNumber(txnMatch[11]),
        swap: parseNumber(txnMatch[12])
    };

    if (txn.type === 'buy') {
        txn.pts = parseNumber(txn.closePrice - txn.openPrice);
    } else if (txn.type === 'sell') {
        txn.pts = parseNumber(txn.openPrice - txn.closePrice);
    }
    txn.rs = parseNumber(txn.pts / config.risk_pts);
    txn.riskAmount = parseNumber(txn.lots * config.contract_size * config.risk_pts);
    txn.processGrade = txn.profit >= 0 ? 'GW' : 'GL';

    txn.profit = parseNumber(txn.pts * txn.lots);

    txns.push(txn);
});

// Write to HTML file

let data = '';
function add(d1 = '') { data = data + d1 + '\n'; }

// <=== START HTML FILE ===>

add(`<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01//EN" "http://www.w3.org/TR/html4/strict.dtd">`);
add('<html>');
add('<head>');
add('<title>Statement: 2234395 - Petro 20MA20 Trailing [OANDA-3723]</title>');
add('<style type="text/css" media="screen">');
add('td { font: 8pt Tahoma,Arial; }');
add('</style>');
add('<style type="text/css" media="print">');
add('td { font: 7pt Tahoma,Arial; }');
add('</style>');
add('<style type="text/css">');
add('.msdate { mso-number-format:"General Date"; }');
add('.mspt   { mso-number-format:\\#\\,\\#\\#0\\.00;  }');
add('</style>');
add('</head>');
add('<body topmargin=1 marginheight=1>');
add('<div align=center>');
add('<div style="font: 20pt Times New Roman"><b>OANDA Corporation</b></div><br></br>');

add('<table cellspacing=1 cellpadding=3 border=0>');
add('<tr align=left>');
add('<td colspan=2><b>Account: 2234395</b></td>');
add('<td colspan=5><b>Name: Petro 20MA20 Trailing [OANDA-3723]</b></td>');
add('<td colspan=2><b>Currency: EUR</b></td>');
add('<td colspan=2><b>Leverage: <!--LEVERAGE--></b></td>');
add('<td colspan=3 align=right><b>2025 June 24, 22:48</b></td></tr>');
add('');

add('<tr align=left><td colspan=13><b>Closed Transactions:</b></td></tr>');
add('<tr align=center bgcolor="#C0C0C0">');
add('<td>Ticket</td><td nowrap>Open Time</td><td>Type</td><td>Size</td><td>Item</td>');
add('<td>Price</td><td>S / L</td><td>T / P</td><td nowrap>Close Time</td>');
add('<td>Price</td><td>Commission</td><td>Taxes</td><td>Swap</td><td>Profit</td></tr>');
add('');

for (let i = 0; i < txns.length; i++) {
    add(`<tr ${i % 2 === 1 ? 'bgcolor=#E0E0E0 ' : ''}align=right>`);
    add(`<td title="#240610 market ${txns[i].type}">${txns[i].ticket}</td>`);
    add(`<td class=msdate nowrap>${txns[i].openTime}</td>`);
    add(`<td>${txns[i].type}</td>`);
    add(`<td class=mspt>${txns[i].lots}</td>`);
    add(`<td>${txns[i].symbol}</td>`);

    add(`<td style="mso-number-format:0\\.0;">${txns[i].openPrice}</td>`);
    add(`<td style="mso-number-format:0\\.0;">${txns[i].sl}</td>`);
    add(`<td style="mso-number-format:0\\.0;">${txns[i].tp}</td>`);
    add(`<td class=msdate nowrap>${txns[i].closeTime}</td>`);
    add(`<td style="mso-number-format:0\\.0;">${txns[i].closePrice}</td>`);
    add(`<td class=mspt>${txns[i].commission}</td>`);
    add(`<td class=mspt>${txns[i].taxes}</td>`);
    add(`<td class=mspt>${txns[i].swap}</td>`);
    add(`<td class=mspt>${txns[i].profit}</td>`);
    add('</tr>');
}

add('<tr align=right>');
add('<td colspan=10>&nbsp;</td>');
add('<td class=mspt>0.00</td>');
add('<td class=mspt>0.00</td>');
add('<td class=mspt>0.00</td>');
add('<td class=mspt>11 675.00</td>');
add('</tr>');

add('<tr align=right>');
add('<td colspan=12 align=right><b>Closed P/L:</b></td>');
add('<td colspan=2 align=right title="Commission + Swap + Profit + Taxes" class=mspt><b>11 675.00</b></td>');
add('</tr>');

add('<tr align=left><td colspan=14><b>Open Trades:</b></td></tr>');
add('<tr align=center bgcolor="#C0C0C0">');
add('<td>Ticket</td><td nowrap>Open Time</td><td>Type</td><td>Size</td><td>Item</td>');
add('<td>Price</td><td>S / L</td><td>T / P</td><td>&nbsp;</td>');
add('<td>Price</td><td>Commission</td><td>Taxes</td><td>Swap</td><td>Profit</td></tr>');
add('<tr align=right><td colspan=13 align=center>No transactions</td></tr>');

add('<tr align=right>');
add('<td colspan=10>&nbsp;</td>');
add('<td class=mspt>0.00</td>');
add('<td class=mspt>0.00</td>');
add('<td class=mspt>0.00</td>');
add('<td class=mspt>0.00</td>');
add('</tr>');
add('<tr><td colspan=10>&nbsp;</td><td colspan=2 align=right><b>Floating P/L:</b></td>');
add('<td colspan=2 align=right title="Commission + Swap + Profit" class=mspt><b>0.00</b></td></tr>');

add('<tr align=left><td colspan=14><b>Working Orders:</b></td></tr>');
add('<tr align=center bgcolor="#C0C0C0">');
add('<td>Ticket</td><td nowrap>Open Time</td><td>Type</td><td>Size</td><td>Item</td>');
add(' <td>Price</td><td>S / L</td><td>T / P</td><td colspan=2 nowrap>Market Price</td><td colspan=4>&nbsp;</td></tr>');
add('<tr align=right><td colspan=13 align=center>No transactions</td></tr>');

add('<tr><td colspan=14 style="font: 1pt arial">&nbsp;</td></tr>');

add('<tr align=left><td colspan=14><b>Summary:</b></td></tr>');
add('<tr align=right>');
add('<td colspan=2><b>Deposit/Withdrawal:</b></td>');
add('<td colspan=2 class=mspt><b>-18 190.00</b></td>');
add('<td colspan=4><b>Credit Facility:</b></td>');
add('<td class=mspt><b>0.00</b></td>');
add('<td colspan=5>&nbsp;</td></tr>');
    
add('<tr align=right>');
add('<td colspan=2><b>Closed Trade P/L:</b></td>');
add('<td colspan=2 class=mspt><b>11 675.00</b></td>');
add('<td colspan=4><b>Floating P/L:</b></td>');
add('<td class=mspt><b>0.00</b></td>');
add('<td colspan=3><b>Margin:</b></td>');
add('<td colspan=2 class=mspt><b>0.00</b></td></tr>');

add('<tr align=right>');
add('<td colspan=2><b>Balance:</b></td>');
add('<td colspan=2 class=mspt><b>0.00</b></td>');
add('<td colspan=4><b>Equity:</b></td>');
add('<td class=mspt><b>0.00</b></td>');
add('<td colspan=3><b>Free Margin:</b></td>');
add('<td colspan=2 class=mspt><b>0.00</b></td></tr>');
    
add('<tr><td colspan=14 style="font: 1pt arial">&nbsp;</td></tr>');
add('<tr align=left><td colspan=14><b>Details:</b></td></tr>');

add('<tr align=center><td colspan=14><img src="DetailedStatement.gif" width=820 height=200 border=0 alt="Graph"></td></tr>');

add('<tr align=right>');
add('<td colspan=2><b>Gross Profit:</b></td>');
add('<td colspan=2 class=mspt><b>40 373.75</b></td>');
add('<td colspan=4><b>Gross Loss:</b></td>');
add('<td class=mspt><b>28 698.75</b></td>');
add('<td colspan=3><b>Total Net Profit:</b></td>');
add('<td colspan=2 class=mspt><b>11 675.00</b></td></tr>');
    
add('<tr align=right>');
add('<td colspan=2><b>Profit Factor:</b></td>');
add('<td colspan=2 class=mspt><b>1.41</b></td>');
add('<td colspan=4><b>Expected Payoff:</b></td>');
add('<td class=mspt><b>124.20</b></td>');
add('<td colspan=5>&nbsp;</td></tr>');
    
add('<tr align=right>');
add('<td colspan=2><b>Absolute Drawdown:</b></td>');
add('<td colspan=2 class=mspt><b>806.25</b></td>');
add('<td colspan=4><b>Maximal Drawdown:</b></td>');
add('<td class=mspt><b>6 175.00 (51.96%)</b></td>');
add('<td colspan=3><b>Relative Drawdown:</b></td>');
add('<td colspan=2 class=mspt><b>51.96% (6 175.00)</b></td></tr>');

add('<tr><td colspan=14 style="font: 1pt arial">&nbsp;</td></tr>');
    
add('<tr align=right>');
add('<td colspan=2><b>Total Trades:</b></td>');
add('<td colspan=2 class=mspt><b>94</b></td>');
add('<td colspan=4><b>Short Positions (won %):</b></td>');
add('<td class=mspt><b>46 (36.96%)</b></td>');
add('<td colspan=3><b>Long Positions (won %):</b></td>');
add('<td colspan=2 class=mspt><b>48 (41.67%)</b></td></tr>');

add('<tr align=right>');
add('<td colspan=8><b>Profit Trades (% of total):</b></td>');
add('<td class=mspt><b>37 (39.36%)</b></td>');
add('<td colspan=3><b>Loss trades (% of total):</b></td>');
add('<td colspan=2 class=mspt><b>57 (60.64%)</b></td></tr>');

add('<tr align=right>');
add('<td colspan=2><b>Largest</b></td>');
add('<td colspan=6><b>profit trade:</b></td>');
add('<td class=mspt><b>5 265.00</b></td>');
add('<td colspan=3><b>loss trade:</b></td>');
add('<td colspan=2 class=mspt><b>-840.00</b></td></tr>');

add('<tr align=right>');
add('<td colspan=2><b>Average</b></td>');
add('<td colspan=6><b>profit trade:</b></td>');
add('<td class=mspt><b>1 091.18</b></td>');
add('<td colspan=3><b>loss trade:</b></td>');
add('<td colspan=2 class=mspt><b>-503.49</b></td></tr>');

add('<tr align=right>');
add('<td colspan=2><b>Maximum</b></td>');
add('<td colspan=6><b>consecutive wins ($):</b></td>');
add('<td class=mspt><b>4 (2 785.00)</b></td>');
add('<td colspan=3><b>consecutive losses ($):</b></td>');
add('<td colspan=2 class=mspt><b>7 (-3 233.75)</b></td></tr>');

add('<tr align=right>');
add('<td colspan=2><b>Maximal</b></td>');
add('<td colspan=6><b>consecutive profit (count):</b></td>');
add('<td class=mspt><b>10 528.75 (3)</b></td>');
add('<td colspan=3><b>consecutive loss (count):</b></td>');
add('<td colspan=2 class=mspt><b>-3 233.75 (7)</b></td></tr>');

add('<tr align=right>');
add('<td colspan=2><b>Average</b></td>');
add('<td colspan=6><b>consecutive wins:</b></td>');
add('<td class=mspt><b>2</b></td>');
add('<td colspan=3><b>consecutive losses:</b></td>');
add('<td colspan=2 class=mspt><b>3</b></td></tr>');
add('</table>');
add('</div></body></html>');

// <=== END HTML FILE ===>

fs.writeFileSync('TradeSummary.html', data);
