const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../data/books.json');

// Read all books
function getBooks() {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
}

// Add a new book
function addBook(book) {
    const books = getBooks();

    book.id = books.length > 0
        ? Math.max(...books.map(b => b.id)) + 1
        : 1;

    books.push(book);

    fs.writeFileSync(filePath, JSON.stringify(books, null, 4));

    return book;
}

// Update an existing book
function updateBook(id, updatedData) {
    const books = getBooks();

    const index = books.findIndex(book => book.id === id);

    if (index === -1) {
        return null;
    }

    books[index] = {
        ...books[index],
        ...updatedData,
        id: id
    };

    fs.writeFileSync(filePath, JSON.stringify(books, null, 4));

    return books[index];
}

// Delete a book
function deleteBook(id) {
    const books = getBooks();

    const index = books.findIndex(book => book.id === id);

    if (index === -1) {
        return null;
    }

    const deletedBook = books.splice(index, 1)[0];

    fs.writeFileSync(filePath, JSON.stringify(books, null, 4));

    return deletedBook;
}

module.exports = {
    getBooks,
    addBook,
    updateBook,
    deleteBook
};