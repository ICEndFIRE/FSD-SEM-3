const express = require('express');

const {
    getBooks,
    addBook,
    updateBook,
    deleteBook
} = require('./modules/bookOperations');

const app = express();

app.use(express.json());

// GET: Home Route
app.get('/', (req, res) => {

    res.send('Welcome to Library Management System using Express');

});

// GET: Fetch All Books
app.get('/api/books', (req, res) => {

    res.json(getBooks());

});

// GET: Fetch Book by ID
app.get('/api/books/:id', (req, res) => {

    const id = parseInt(req.params.id);

    const book = getBooks().find(b => b.id === id);

    if (book) {
        res.json(book);
    } else {
        res.status(404).json({
            message: 'Book not found'
        });
    }

});

// POST: Add New Book
app.post('/api/books', (req, res) => {

    const { title, author, category } = req.body;

    if (!title || !author || !category) {
        return res.status(400).json({
            message: 'Title, author and category are required'
        });
    }

    const newBook = addBook({
        title,
        author,
        category
    });

    res.status(201).json({
        message: 'Book added successfully',
        book: newBook
    });

});

// PUT: Update Book
app.put('/api/books/:id', (req, res) => {

    const id = parseInt(req.params.id);

    const updatedBook = updateBook(id, req.body);

    if (updatedBook) {
        res.json({
            message: 'Book updated successfully',
            book: updatedBook
        });
    } else {
        res.status(404).json({
            message: 'Book not found'
        });
    }

});

// DELETE: Delete Book
app.delete('/api/books/:id', (req, res) => {

    const id = parseInt(req.params.id);

    const deletedBook = deleteBook(id);

    if (deletedBook) {
        res.json({
            message: 'Book deleted successfully',
            book: deletedBook
        });
    } else {
        res.status(404).json({
            message: 'Book not found'
        });
    }

});

// Start Express Server
app.listen(4000, () => {
    console.log('Express Server running at http://localhost:4000');
});