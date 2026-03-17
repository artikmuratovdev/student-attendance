const router = require('express').Router();
const ctrl = require('../controllers/session.controller');
const { protect, teacherOnly } = require('../middleware/auth.middleware');

router.use(protect);
router.post('/', teacherOnly, ctrl.createSession);
router.get('/mine', teacherOnly, ctrl.getMySessions);
router.patch('/:id/refresh-otp', teacherOnly, ctrl.refreshOTP);
router.patch('/:id/close', teacherOnly, ctrl.closeSession);
router.get('/:id/stats', teacherOnly, ctrl.getSessionStats);

module.exports = router;
