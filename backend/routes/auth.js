const express = require('express');
const router = express.Router();
const { register, login, getProfile, updateProfile, addSkills } = require('../controllers/authController');
const { verifyToken } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.get('/profile', verifyToken, getProfile);
router.put('/profile', verifyToken, updateProfile);
router.post('/skills', verifyToken, addSkills);

module.exports = router;
