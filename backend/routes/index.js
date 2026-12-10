const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const auth = require('../controllers/authController');
const users = require('../controllers/userController');
const projects = require('../controllers/projectController');
const bugs = require('../controllers/bugController');
const tasks = require('../controllers/taskController');
const comments = require('../controllers/commentController');
const notifications = require('../controllers/notificationController');
const dashboard = require('../controllers/dashboardController');

// Public
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);

// Everything below requires a valid JWT
router.use(protect);
router.get('/auth/me', auth.me);
router.put('/auth/profile', auth.updateProfile);

router.get('/users', users.listUsers);
router.patch('/users/:id/role', authorize('admin'), users.setRole);

router.route('/projects').get(projects.listProjects).post(authorize('admin'), projects.createProject);
router.route('/projects/:id').get(projects.getProject).put(projects.updateProject).delete(authorize('admin'), projects.deleteProject);

router.route('/bugs').get(bugs.listBugs).post(bugs.createBug);
router.route('/bugs/:id').get(bugs.getBug).put(bugs.updateBug).delete(bugs.deleteBug);

router.route('/tasks').get(tasks.listTasks).post(tasks.createTask);
router.route('/tasks/:id').get(tasks.getTask).put(tasks.updateTask).delete(tasks.deleteTask);

router.route('/comments').get(comments.listComments).post(comments.createComment);
router.delete('/comments/:id', comments.deleteComment);

router.get('/notifications', notifications.list);
router.patch('/notifications/read-all', notifications.markAllRead);
router.patch('/notifications/:id/read', notifications.markRead);

router.get('/dashboard', dashboard.getDashboard);
router.get('/activities', dashboard.listActivities);

module.exports = router;
