const router = require('express').Router();
const ctrl = require('../controllers/auth.controller');
const { protect, superuserOnly } = require('../middleware/auth.middleware');

router.post('/telegram',    ctrl.telegramAuth);
router.post('/register',    ctrl.register);
router.post('/login',       ctrl.login);
router.get ('/me',          protect, ctrl.getMe);
router.patch('/set-role',   protect, ctrl.setRole);

// Superuser endpointlari
router.post  ('/teachers',        protect, superuserOnly, ctrl.addTeacher);
router.delete('/teachers/:id',    protect, superuserOnly, ctrl.removeTeacher);
router.get   ('/teachers',        protect, superuserOnly, ctrl.listTeachers);

module.exports = router;