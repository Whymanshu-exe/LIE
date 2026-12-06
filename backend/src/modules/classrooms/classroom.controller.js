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

module.exports = {
  createClassroom,
  deleteClassroom,
  enrollStudent,
  getClassroom,
  listClassrooms,
  listStudents,
  removeStudent,
  updateClassroom
};
