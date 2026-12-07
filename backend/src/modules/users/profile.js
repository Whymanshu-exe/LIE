function isStudentProfileComplete(user) {
  return Boolean(
    user.displayName &&
    user.profileAvatar &&
    user.grade &&
    user.interestedSubjects?.length
  );
}

function getUserProfile(user) {
  return {
    displayName: user.displayName,
    profileAvatar: user.profileAvatar,
    grade: user.grade,
    subjects: user.interestedSubjects || [],
    profileComplete: isStudentProfileComplete(user)
  };
}

module.exports = { getUserProfile, isStudentProfileComplete };
