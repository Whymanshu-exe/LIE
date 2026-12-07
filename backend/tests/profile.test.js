const test = require('node:test');
const assert = require('node:assert/strict');
const { getUserProfile } = require('../src/modules/users/profile');

test('student profile is incomplete until all setup details are saved', () => {
  assert.deepEqual(getUserProfile({
    displayName: null,
    profileAvatar: null,
    grade: null,
    interestedSubjects: []
  }), {
    displayName: null,
    profileAvatar: null,
    grade: null,
    subjects: [],
    profileComplete: false
  });
});

test('student profile is complete when display name, avatar, grade, and subjects exist', () => {
  assert.deepEqual(getUserProfile({
    displayName: 'Sam',
    profileAvatar: 'avatar-3',
    grade: 10,
    interestedSubjects: ['Science']
  }), {
    displayName: 'Sam',
    profileAvatar: 'avatar-3',
    grade: 10,
    subjects: ['Science'],
    profileComplete: true
  });
});
