const router = require('express').Router();
const ctrl = require('../controllers/attendance.controller');
const { protect } = require('../middleware/auth.middleware');

router.use(protect);
router.post('/mark', ctrl.markAttendance);
router.get('/mine', ctrl.getMyAttendance);

module.exports = router;
