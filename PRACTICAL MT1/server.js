const http = require('http');
const fs = require('fs');
const path = require('path');

const {
    getBooks,
    addBook,
    updateBook,
    deleteBook
} = require('./modules/bookOperations');

const server = http.createServer((req, res) => {

    res.setHeader('Content-Type', 'application/json');

    // GET: Home Route
    if (req.method === 'GET' && req.url === '/') {

        res.end(JSON.stringify({
            message: 'Welcome to Library Management System'
        }));

    }

    // GET: Fetch All Books
    else if (req.method === 'GET' && req.url === '/books') {

        res.end(JSON.stringify(getBooks()));

    }

    // GET: Fetch Book by ID
    else if (req.method === 'GET' && /^\/books\/\d+$/.test(req.url)) {

        const id = parseInt(req.url.split('/')[2]);

        const book = getBooks().find(b => b.id === id);

        if (book) {
            res.end(JSON.stringify(book));
        } else {
            res.statusCode = 404;
            res.end(JSON.stringify({
                message: 'Book not found'
            }));
        }

    }

    // POST: Add a New Book
    else if (req.method === 'POST' && req.url === '/books') {

        let body = '';

        req.on('data', chunk => {
            body += chunk;
        });

        req.on('end', () => {

            try {
                const book = JSON.parse(body);

                if (!book.title || !book.author || !book.category) {
                    res.statusCode = 400;
                    return res.end(JSON.stringify({
                        message: 'Title, author and category are required'
                    }));
                }

                const newBook = addBook(book);

                res.statusCode = 201;
                res.end(JSON.stringify(newBook));

            } catch (error) {
                res.statusCode = 400;
                res.end(JSON.stringify({
                    message: 'Invalid JSON'
                }));
            }

        });

    }

    // PUT: Update Book
    else if (req.method === 'PUT' && /^\/books\/\d+$/.test(req.url)) {

        const id = parseInt(req.url.split('/')[2]);

        let body = '';

        req.on('data', chunk => {
            body += chunk;
        });

        req.on('end', () => {

            try {
                const updatedData = JSON.parse(body);

                const updatedBook = updateBook(id, updatedData);

                if (updatedBook) {
                    res.end(JSON.stringify({
                        message: 'Book updated successfully',
                        book: updatedBook
                    }));
                } else {
                    res.statusCode = 404;
                    res.end(JSON.stringify({
                        message: 'Book not found'
                    }));
                }

            } catch (error) {
                res.statusCode = 400;
                res.end(JSON.stringify({
                    message: 'Invalid JSON'
                }));
            }

        });

    }

    // DELETE: Delete Book
    else if (req.method === 'DELETE' && /^\/books\/\d+$/.test(req.url)) {

        const id = parseInt(req.url.split('/')[2]);

        const deletedBook = deleteBook(id);

        if (deletedBook) {
            res.end(JSON.stringify({
                message: 'Book deleted successfully',
                book: deletedBook
            }));
        } else {
            res.statusCode = 404;
            res.end(JSON.stringify({
                message: 'Book not found'
            }));
        }

    }

    // GET: Serve Static File Using FS Module
    else if (req.method === 'GET' && req.url === '/library-info') {

        const filePath = path.join(__dirname, 'public', 'library.txt');

        fs.readFile(filePath, 'utf8', (err, data) => {

            if (err) {
                res.statusCode = 500;
                return res.end(JSON.stringify({
                    message: 'Unable to read file'
                }));
            }

            res.setHeader('Content-Type', 'text/plain');
            res.end(data);

        });

    }

    // Invalid Route
    else {

        res.statusCode = 404;

        res.end(JSON.stringify({
            message: 'Route not found'
        }));

    }

});

// Start Server
server.listen(3000, () => {
    console.log('Node HTTP Server running at http://localhost:3000');
});