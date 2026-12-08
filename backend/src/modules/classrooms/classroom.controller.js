const classroomService = require('./classroom.service');

async function createClassroom(req, res) {
  const classroom = await classroomService.createClassroom(req.user.id, req.validated.body);
  return res.status(201).json({
    success: true,
    message: 'Classroom created.',
    data: { classroom }
  });
}

async function listClassrooms(req, res) {
  const classrooms = await classroomService.listClassrooms(req.user);
  return res.status(200).json({
    success: true,
    message: 'Classrooms retrieved.',
    data: { classrooms }
  });
}

async function getClassroom(req, res) {
  const classroom = await classroomService.getClassroom(
    req.validated.params.classroomId,
    req.user
  );
  return res.status(200).json({
    success: true,
    message: 'Classroom retrieved.',
    data: { classroom }
  });
}

async function updateClassroom(req, res) {
  const classroom = await classroomService.updateClassroom(
    req.validated.params.classroomId,
    req.user.id,
    req.validated.body
  );
  return res.status(200).json({
    success: true,
    message: 'Classroom updated.',
    data: { classroom }
  });
}

async function deleteClassroom(req, res) {
  await classroomService.deleteClassroom(req.validated.params.classroomId, req.user.id);
  return res.status(200).json({
    success: true,
    message: 'Classroom deleted.',
    data: {}
  });
}

async function enrollStudent(req, res) {
  const membership = await classroomService.enrollStudent(
    req.validated.params.classroomId,
    req.user.id,
    req.validated.body.email
  );
  const { student, joinedAt } = membership;
  return res.status(201).json({
    success: true,
    message: 'Student enrolled.',
    data: { student: { ...student, joinedAt } }
  });
}

async function listStudents(req, res) {
  const students = await classroomService.listStudents(
    req.validated.params.classroomId,
    req.user.id
  );
  return res.status(200).json({
    success: true,
    message: 'Classroom students retrieved.',
    data: { students }
  });
}

async function removeStudent(req, res) {
  await classroomService.removeStudent(
    req.validated.params.classroomId,
    req.user.id,
    req.validated.params.studentId
  );
  return res.status(200).json({
    success: true,
    message: 'Student removed from classroom.',
    data: {}
  });
}

async function createClassroomMaterial(req, res) {
  const material = await classroomService.createClassroomMaterial(
    req.validated.params.classroomId,
    req.user.id,
    req.validated.body
  );
  return res.status(201).json({
    success: true,
    message: 'Classroom material shared.',
    data: { material }
  });
}

async function listClassroomMaterials(req, res) {
  const materials = await classroomService.listClassroomMaterials(req.user);
  return res.status(200).json({
    success: true,
    message: 'Classroom materials retrieved.',
    data: { materials }
  });
}

async function getClassroomLeaderboard(req, res) {
  const leaderboard = await classroomService.getClassroomLeaderboard(
    req.validated.params.classroomId,
    req.user
  );
  return res.status(200).json({
    success: true,
    message: 'Classroom leaderboard retrieved.',
    data: { leaderboard }
  });
}

async function getClassroomPerformance(req, res) {
  const performance = await classroomService.getClassroomPerformance(
    req.validated.params.classroomId,
    req.user.id
  );
  return res.status(200).json({
    success: true,
    message: 'Classroom performance retrieved.',
    data: { performance }
  });
}

async function getClassroomReport(req, res) {
  const report = await classroomService.getClassroomReport(
    req.validated.params.classroomId,
    req.user.id
  );
  return res.status(200).json({
    success: true,
    message: 'Classroom report retrieved.',
    data: report
  });
}

module.exports = {
  createClassroom,
  createClassroomMaterial,
  deleteClassroom,
  enrollStudent,
  getClassroom,
  getClassroomLeaderboard,
  getClassroomPerformance,
  getClassroomReport,
  listClassroomMaterials,
  listClassrooms,
  listStudents,
  removeStudent,
  updateClassroom
};
