// Creates demo users, subjects and sample notes so you can try the app straight away.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { User, Subject, Material, Chunk } = require('./models');
const { chunkText } = require('./services/chunk');

const NOTES = {
  DBMS: [
    ['Chapter 1: Introduction to DBMS', 'A Database Management System (DBMS) is software that stores, organises and retrieves data. Compared with file systems it reduces data redundancy, keeps data consistent, improves security and allows many users to share the same data at the same time. Common examples are MySQL, Oracle and MongoDB. The three-schema architecture separates the physical, logical and view levels so that a change at one level does not disturb the others.'],
    ['Chapter 2: Keys and ER Model', 'A primary key uniquely identifies each row in a table and cannot be null. A candidate key is any column or set of columns that could serve as the primary key. A foreign key is a column that refers to the primary key of another table and links the two tables. In an ER diagram, entities are shown as rectangles, attributes as ovals and relationships as diamonds. Relationships can be one-to-one, one-to-many or many-to-many.'],
    ['Chapter 3: Normalization', 'Normalization organises tables to reduce redundancy and to avoid update, insert and delete anomalies. First Normal Form (1NF) requires that every cell holds a single value and there are no repeating groups. Second Normal Form (2NF) requires 1NF and removes partial dependency on part of a composite key. Third Normal Form (3NF) requires 2NF and removes transitive dependency, where a non-key column depends on another non-key column.'],
    ['Chapter 4: SQL Basics', 'SQL commands are grouped as DDL, DML, DCL and TCL. DDL commands such as CREATE, ALTER and DROP define the structure of tables. DML commands such as INSERT, UPDATE, DELETE and SELECT work on the data. DCL commands GRANT and REVOKE control access. TCL commands COMMIT and ROLLBACK manage transactions. A JOIN combines rows from two tables using a related column.']
  ],
  JPR: [
    ['Chapter 1: OOP Concepts', 'Java is an object-oriented language. Its four main principles are encapsulation, inheritance, polymorphism and abstraction. A class is a blueprint and an object is an instance of that class. Encapsulation binds data and methods together and hides data using private access. Polymorphism lets the same method name behave differently through overloading and overriding.'],
    ['Chapter 2: Inheritance and Interfaces', 'Inheritance lets a child class reuse the fields and methods of a parent class using the extends keyword. Classes support single, multilevel and hierarchical inheritance. Multiple inheritance is achieved through interfaces, which are declared with the interface keyword and implemented with the implements keyword. An abstract class can contain both abstract and normal methods.'],
    ['Chapter 3: Exception Handling', 'Exceptions are runtime events that disturb the normal flow of a program. Java handles them with try, catch, finally, throw and throws. Code that must always run, such as closing a file, is placed in the finally block. Checked exceptions must be handled or declared, while unchecked exceptions such as NullPointerException occur at runtime.']
  ]
};

async function user(name, email, password, role, extra = {}) {
  return User.findOneAndUpdate({ email }, { name, email, password: await bcrypt.hash(password, 10), role, approved: true, emailVerified: true, profileComplete: true, ...extra }, { upsert: true, new: true });
}

(async () => {
  await connectDB();
  const admin = await user('Admin', 'admin@abhyassarthi.local', 'Admin@123', 'admin');
  const teacher = await user('Demo Teacher', 'teacher@abhyassarthi.local', 'Teacher@123', 'teacher', { department: 'CO' });
  await user('Demo Student', 'student@abhyassarthi.local', 'Student@123', 'student', { department: 'CO', semester: 5 });

  const subjects = {
    DBMS: await Subject.findOneAndUpdate({ code: 'DBMS', department: 'CO' }, { name: 'Database Management System', code: 'DBMS', department: 'CO', semester: 5, teachers: [teacher._id] }, { upsert: true, new: true }),
    JPR: await Subject.findOneAndUpdate({ code: 'JPR', department: 'CO' }, { name: 'Java Programming', code: 'JPR', department: 'CO', semester: 5, teachers: [teacher._id] }, { upsert: true, new: true })
  };

  for (const code of Object.keys(NOTES)) {
    const sub = subjects[code];
    if (await Material.countDocuments({ subject: sub._id })) continue;
    for (const [chapter, text] of NOTES[code]) {
      const title = `${code} Notes - ${chapter.split(':')[0]}`;
      const m = await Material.create({ title, subject: sub._id, chapter, type: 'notes', fileUrl: '', uploadedBy: teacher._id });
      const parts = chunkText(text);
      await Chunk.insertMany(parts.map((t, i) => ({ material: m._id, subject: sub._id, type: 'notes', chapter, docTitle: title, text: t, order: i })));
      m.chunkCount = parts.length;
      await m.save();
    }
  }
  await Chunk.syncIndexes();
  console.log('Seed complete.\n  Admin:   admin@abhyassarthi.local   / Admin@123\n  Teacher: teacher@abhyassarthi.local / Teacher@123\n  Student: student@abhyassarthi.local / Student@123');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
