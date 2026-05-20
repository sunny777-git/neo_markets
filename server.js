const express = require('express');
const http = require('http');
const path = require('path');
const axios = require('axios');

const YahooFinance =
    require('yahoo-finance2').default;

const yahooFinance =
    new YahooFinance();

const { Server } =
    require('socket.io');

const app = express();

const server =
    http.createServer(app);

const io =
    new Server(server, {
        cors: {
            origin: "*"
        }
    });

app.use(
    express.static(
        path.join(__dirname)
    )
);

app.get('/', (req, res) => {

    res.sendFile(
        path.join(__dirname, 'public/index.html')
    );
});

/* BINANCE */

async function fetchBinance(symbol) {

    try {

        const response =
            await axios.get(
                `https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`
            );

        const data =
            response.data;

        return {

            price:
                Number(data.lastPrice)
                    .toLocaleString('en-IN', {
                        maximumFractionDigits: 4
                    }),

            change:
                `${Number(data.priceChange) >= 0 ? '+' : ''}${Number(data.priceChange).toFixed(4)}`,

            percent:
                `${Number(data.priceChangePercent) >= 0 ? '+' : ''}${Number(data.priceChangePercent).toFixed(2)}%`
        };

    } catch (err) {

        console.error(
            `Binance Error ${symbol}`,
            err.message
        );

        return {

            price: '--',
            change: '--',
            percent: '--'
        };
    }
}

/* METALS */

async function fetchMetal(symbol) {

    try {

        const response =
            await axios.get(
                `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`
            );

        const result =
            response.data.chart.result[0];

        const meta =
            result.meta;

        const current =
            meta.regularMarketPrice;

        const previous =
            meta.previousClose;

        const change =
            current - previous;

        const percent =
            (change / previous) * 100;

        return {

            price:
                Number(current)
                    .toLocaleString('en-IN', {
                        maximumFractionDigits: 2
                    }),

            change:
                `${change >= 0 ? '+' : ''}${change.toFixed(2)}`,

            percent:
                `${percent >= 0 ? '+' : ''}${percent.toFixed(2)}%`
        };

    } catch (err) {

        console.error(
            `Metal Error ${symbol}`,
            err.message
        );

        return {

            price: '--',
            change: '--',
            percent: '--'
        };
    }
}

/* YAHOO FORMAT */

function formatMarket(data) {

    return {

        price:
            Number(data.regularMarketPrice)
                .toLocaleString('en-IN', {
                    maximumFractionDigits: 2
                }),

        change:
            `${data.regularMarketChange >= 0 ? '+' : ''}${data.regularMarketChange.toFixed(2)}`,

        percent:
            `${data.regularMarketChangePercent >= 0 ? '+' : ''}${data.regularMarketChangePercent.toFixed(2)}%`
    };
}

/* FETCH ALL MARKETS */

async function fetchMarkets() {

    try {

        const [
            nifty,
            sensex,
            banknifty,
            btc,
            eth,
            xrp,
            doge,
            gold,
            silver,
            copper
        ] = await Promise.all([

            yahooFinance.quote('^NSEI'),

            yahooFinance.quote('^BSESN'),

            yahooFinance.quote('^NSEBANK'),

            yahooFinance.quote('BTC-USD'),

            yahooFinance.quote('ETH-USD'),

            fetchBinance('XRPUSDT'),

            fetchBinance('DOGEUSDT'),

            fetchMetal('GC=F'),

            fetchMetal('SI=F'),

            fetchMetal('HG=F')

        ]);

        const forex =
            await axios.get(
                'https://open.er-api.com/v6/latest/USD'
            );

        const rates =
            forex.data.rates;

        return {

            nifty:
                formatMarket(nifty),

            sensex:
                formatMarket(sensex),

            banknifty:
                formatMarket(banknifty),

            giftnifty:
                formatMarket(nifty),

            gold,
            silver,
            copper,

            btc:
                formatMarket(btc),

            eth:
                formatMarket(eth),

            xrp,
            doge,

            usd: {

                price:
                    rates.INR.toFixed(2),

                change: '--',

                percent: '--'
            },

            gbp: {

                price:
                    (rates.INR / rates.GBP)
                        .toFixed(2),

                change: '--',

                percent: '--'
            },

            eur: {

                price:
                    (rates.INR / rates.EUR)
                        .toFixed(2),

                change: '--',

                percent: '--'
            },

            kwd: {

                price:
                    (rates.INR / rates.KWD)
                        .toFixed(2),

                change: '--',

                percent: '--'
            }

        };

    } catch (err) {

        console.error(
            'Fetch Error:',
            err.message
        );

        return null;
    }
}

/* SOCKET */

io.on('connection', (socket) => {

    console.log(
        'Client Connected:',
        socket.id
    );

    const sendLiveData =
        async () => {

            const data =
                await fetchMarkets();

            if (data) {

                io.emit(
                    'market-update',
                    data
                );
            }
        };

    sendLiveData();

    const interval =
        setInterval(
            sendLiveData,
            10000
        );

    socket.on('disconnect', () => {

        console.log(
            'Client Disconnected:',
            socket.id
        );

        clearInterval(interval);
    });
});

/* START SERVER */

server.listen(3000, () => {

    console.log(
        'Server Running On Port 3000'
    );
});