const express = require('express');
const router = express.Router();
const { applyToJob, getApplicants, getMyApplications, updateApplicationStatus } = require('../controllers/applicationController');
const { verifyToken, requireRole } = require('../middleware/auth');

router.post('/', verifyToken, requireRole('applicant'), applyToJob);
router.get('/my', verifyToken, requireRole('applicant'), getMyApplications);
router.get('/job/:jobId', verifyToken, requireRole('recruiter'), getApplicants);
router.patch('/:id/status', verifyToken, requireRole('recruiter'), updateApplicationStatus);

module.exports = router;
