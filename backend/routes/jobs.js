const express = require('express');
const router = express.Router();
const { createJob, getJobs, getJobById, getMyJobs, deleteJob } = require('../controllers/jobController');
const { verifyToken, requireRole } = require('../middleware/auth');

router.post('/', verifyToken, requireRole('recruiter'), createJob);
router.get('/', getJobs);
router.get('/my', verifyToken, requireRole('recruiter'), getMyJobs);
router.get('/:id', getJobById);
router.delete('/:id', verifyToken, requireRole('recruiter'), deleteJob);

module.exports = router;
