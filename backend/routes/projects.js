const express = require('express');
const router = express.Router();
const { uploadProject, getProjects, verifyProject } = require('../controllers/projectController');
const { verifyToken, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.post('/upload', verifyToken, requireRole('applicant'), upload.single('file'), uploadProject);
router.get('/', verifyToken, getProjects);
router.post('/:id/verify', verifyToken, verifyProject);

module.exports = router;
