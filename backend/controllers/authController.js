const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { jwtSecret, jwtExpiry } = require('../config/config');

/**
 * POST /api/auth/register
 */
const register = async (req, res) => {
  try {
    const { name, email, password, role, github_username } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ success: false, message: 'All fields required' });
    }

    if (!['applicant', 'recruiter'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const password_hash = await bcrypt.hash(password, 12);
    const [result] = await db.query(
      'INSERT INTO users (name, email, password_hash, role, github_username) VALUES (?, ?, ?, ?, ?)',
      [name, email, password_hash, role, github_username || null]
    );

    const token = jwt.sign(
      { id: result.insertId, email, role, name },
      jwtSecret,
      { expiresIn: jwtExpiry }
    );

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      token,
      user: { id: result.insertId, name, email, role, github_username: github_username || null }
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * POST /api/auth/login
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password required' });
    }

    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      jwtSecret,
      { expiresIn: jwtExpiry }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        github_username: user.github_username,
        avatar_url: user.avatar_url,
        bio: user.bio
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * GET /api/auth/profile
 */
const getProfile = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, name, email, role, github_username, avatar_url, bio, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'User not found' });

    // Get user skills
    const [skills] = await db.query(
      `SELECT s.name, s.category, us.confidence, us.source 
       FROM user_skills us JOIN skills s ON us.skill_id = s.id 
       WHERE us.user_id = ? ORDER BY us.confidence DESC`,
      [req.user.id]
    );

    res.json({ success: true, user: { ...rows[0], skills } });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * PUT /api/auth/profile
 */
const updateProfile = async (req, res) => {
  try {
    const { name, github_username, bio } = req.body;

    await db.query(
      'UPDATE users SET name = ?, github_username = ?, bio = ? WHERE id = ?',
      [name || req.user.name, github_username || null, bio || null, req.user.id]
    );

    res.json({ success: true, message: 'Profile updated' });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * POST /api/auth/skills
 * Add/update skills manually
 */
const addSkills = async (req, res) => {
  try {
    const { skills } = req.body; // [{ name, confidence }]
    if (!Array.isArray(skills)) {
      return res.status(400).json({ success: false, message: 'Skills must be an array' });
    }

    for (const skill of skills) {
      // Upsert skill in master table
      await db.query('INSERT IGNORE INTO skills (name) VALUES (?)', [skill.name]);
      const [skillRow] = await db.query('SELECT id FROM skills WHERE name = ?', [skill.name]);
      const skillId = skillRow[0].id;

      // Upsert user_skills
      await db.query(
        `INSERT INTO user_skills (user_id, skill_id, confidence, source) VALUES (?, ?, ?, 'manual')
         ON DUPLICATE KEY UPDATE confidence = GREATEST(confidence, ?), source = 'manual'`,
        [req.user.id, skillId, skill.confidence || 80, skill.confidence || 80]
      );
    }

    res.json({ success: true, message: `${skills.length} skill(s) added/updated` });
  } catch (err) {
    console.error('Add skills error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = { register, login, getProfile, updateProfile, addSkills };
