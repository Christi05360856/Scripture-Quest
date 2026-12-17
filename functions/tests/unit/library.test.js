'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('isEligibleLibraryBook blocks unapproved, pending_rights, rejected, and demo placeholder books', () => {
  const { isEligibleLibraryBook, sanitizeBookMeta } = require('../../lib/library/catalogue.js');

  assert.equal(isEligibleLibraryBook({
    id: 'pilgrim',
    title: "The Pilgrim's Progress",
    author: 'John Bunyan',
    rightsStatus: 'public_domain',
    isApproved: true
  }), true);

  assert.equal(isEligibleLibraryBook({
    id: 'licensed-1',
    title: 'Licensed Devotional',
    author: 'Verified Author',
    rightsStatus: 'licensed',
    isApproved: true
  }), true);

  // Blocked cases
  assert.equal(isEligibleLibraryBook({
    id: 'harmattan',
    title: 'Lamp in the Harmattan',
    author: 'Demo Author A',
    rightsStatus: 'public_domain',
    isApproved: true
  }), false);

  assert.equal(isEligibleLibraryBook({
    id: 'pending-1',
    title: 'Pending Book',
    author: 'Author',
    rightsStatus: 'pending_rights',
    isApproved: true
  }), false);

  assert.equal(isEligibleLibraryBook({
    id: 'unapproved-1',
    title: 'Unapproved Book',
    author: 'Author',
    rightsStatus: 'licensed',
    isApproved: false
  }), false);

  assert.equal(isEligibleLibraryBook({
    id: 'placeholder-1',
    title: 'Sample',
    author: 'Real Name',
    rightsStatus: 'public_domain',
    isApproved: true,
    isDemoPlaceholder: true
  }), false);

  const sanitized = sanitizeBookMeta({
    id: 'pilgrim',
    title: "The Pilgrim's Progress",
    author: 'John Bunyan',
    rightsStatus: 'public_domain',
    isApproved: true,
    publishedYear: '1678'
  });
  assert.equal(sanitized.id, 'pilgrim');
  assert.equal(sanitized.rightsStatus, 'public_domain');
  assert.equal('chapters' in sanitized, false);
});
