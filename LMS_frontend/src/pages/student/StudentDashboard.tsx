import React, { Suspense, lazy, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { StudentHomeView } from '../../features/student/components/StudentHomeView';
import { RedeemAccessCodeModal } from '../../features/student/components/RedeemAccessCodeModal';
import { useAuth } from '../../context/useAuth';
import { useStudentCourses } from '../../features/courses';
import { useCourseLessons } from '../../features/lessons/hooks/useCourseLessons';
import { useStudentWatchHistory } from '../../features/lessons/hooks/useProgress';
import type { Lesson } from '../../features/lessons/types/lesson';
import {
  Video,
  FileText,
  CalendarCheck,
  Home,
  User,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { isStudentVerified } from '../../utils/subscriptionUtils';
import type { Grade } from '../../types/grade';

const StudentLessonsView = lazy(() =>
  import('../../features/lessons/components/StudentLessonsView').then((m) => ({
    default: m.StudentLessonsView,
  }))
);
const StudentProfileCard = lazy(() =>
  import('../../features/student/components/StudentProfileCard').then((m) => ({
    default: m.StudentProfileCard,
  }))
);
const StudentAssessmentsView = lazy(() =>
  import('../../features/student/components/StudentAssessmentsView').then((m) => ({
    default: m.StudentAssessmentsView,
  }))
);
const StudentAttendanceCard = lazy(() =>
  import('../../features/attendance/components/StudentAttendanceCard').then((m) => ({
    default: m.StudentAttendanceCard,
  }))
);

const TabLoadingFallback: React.FC = () => (
  <div className="space-y-4 animate-pulse" aria-busy="true">
    <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="h-6 w-44 rounded-xl bg-slate-200/80" />
        <div className="h-9 w-28 rounded-xl bg-slate-100" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
        <div className="h-32 rounded-2xl bg-slate-100" />
        <div className="h-32 rounded-2xl bg-slate-100" />
        <div className="h-32 rounded-2xl bg-slate-100 hidden lg:block" />
      </div>
    </div>
    <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-400 pt-1">
      <Loader2 size={16} className="animate-spin text-[#0D8A82]" />
      <span>جاري تحميل القسم...</span>
    </div>
  </div>
);

const validStudentTabs = [
  'home',
  'courses',
  'lessons',
  'quizzes',
  'attendance',
  'profile',
];

const studentNavItems = [
  { id: 'home', label: 'الرئيسية', icon: <Home size={20} /> },
  { id: 'lessons', label: 'المحاضرات والدروس', icon: <Video size={20} /> },
  { id: 'quizzes', label: 'الاختبارات والتقييم', icon: <FileText size={20} /> },
  { id: 'attendance', label: 'سجل الحضور', icon: <CalendarCheck size={20} /> },
  { id: 'profile', label: 'الملف الشخصي', icon: <User size={20} /> },
];

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab = tabParam && validStudentTabs.includes(tabParam) ? tabParam : 'home';

  const selectedCourseId = searchParams.get('courseId') || '';
  const selectedLessonId = searchParams.get('lessonId') || '';
  const selectedQuizId = searchParams.get('quizId') || '';
  const selectedExamId = searchParams.get('examId') || '';

  const [isSolvingQuiz, setIsSolvingQuiz] = useState<boolean>(false);
  const [isSolvingExam, setIsSolvingExam] = useState<boolean>(false);
  const [pendingNavAction, setPendingNavAction] = useState<(() => void) | null>(null);

  const hasUnsentQuizAnswers = React.useCallback((): boolean => {
    if (!isSolvingQuiz || !selectedQuizId) return false;
    try {
      const key = user?.id
        ? `lms_quiz_draft_answers_${user.id}_${selectedQuizId}`
        : `lms_quiz_draft_answers_${selectedQuizId}`;
      const draft = localStorage.getItem(key);
      if (!draft) return false;
      const parsed = JSON.parse(draft);
      return Boolean(parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0);
    } catch {
      return false;
    }
  }, [isSolvingQuiz, selectedQuizId, user]);

  const hasActiveAssessmentInProgress = React.useCallback((): boolean => {
    if (isSolvingExam && selectedExamId) return true;
    return hasUnsentQuizAnswers();
  }, [isSolvingExam, selectedExamId, hasUnsentQuizAnswers]);

  const executeOrConfirmNav = (action: () => void) => {
    if (hasActiveAssessmentInProgress()) {
      setPendingNavAction(() => action);
    } else {
      action();
    }
  };

  const handleSelectTab = (tabId: string) => {
    executeOrConfirmNav(() => {
      const nextParams: Record<string, string> = { tab: tabId };
      if (selectedCourseId) nextParams.courseId = selectedCourseId;
      if (selectedLessonId) nextParams.lessonId = selectedLessonId;
      if (selectedQuizId) nextParams.quizId = selectedQuizId;
      if (selectedExamId) nextParams.examId = selectedExamId;
      setSearchParams(nextParams);
    });
  };

  const handleSelectExam = (examId: string) => {
    executeOrConfirmNav(() => {
      const nextParams: Record<string, string> = { tab: activeTab };
      if (selectedCourseId) nextParams.courseId = selectedCourseId;
      if (selectedLessonId) nextParams.lessonId = selectedLessonId;
      if (selectedQuizId) nextParams.quizId = selectedQuizId;
      if (examId) nextParams.examId = examId;
      setSearchParams(nextParams);
    });
  };

  const handleBackToExams = () => {
    const nextParams: Record<string, string> = { tab: activeTab };
    if (selectedCourseId) nextParams.courseId = selectedCourseId;
    if (activeTab === 'lessons' && selectedLessonId) nextParams.lessonId = selectedLessonId;
    setSearchParams(nextParams);
    setIsSolvingExam(false);
  };

  const handleSelectCourse = (courseId: string) => {
    executeOrConfirmNav(() => {
      const targetTab = (activeTab === 'home' || activeTab === 'courses') ? 'lessons' : activeTab;
      const nextParams: Record<string, string> = { tab: targetTab, courseId };
      setSearchParams(nextParams);
      setIsSolvingQuiz(false);
      setIsSolvingExam(false);
    });
  };

  const handleSelectLesson = (lessonId: string) => {
    executeOrConfirmNav(() => {
      const nextParams: Record<string, string> = { tab: activeTab };
      if (selectedCourseId) nextParams.courseId = selectedCourseId;
      if (lessonId && lessonId !== selectedLessonId) {
        nextParams.lessonId = lessonId;
      }
      setSearchParams(nextParams);
      setIsSolvingQuiz(false);
      setIsSolvingExam(false);
    });
  };

  const handleSelectQuiz = (quizId: string) => {
    const nextParams: Record<string, string> = { tab: activeTab };
    if (selectedCourseId) nextParams.courseId = selectedCourseId;
    if (selectedLessonId) nextParams.lessonId = selectedLessonId;
    if (quizId && quizId !== selectedQuizId) {
      nextParams.quizId = quizId;
    }
    setSearchParams(nextParams, { preventScrollReset: true });
    setIsSolvingQuiz(false);
  };

  const handleCloseQuiz = () => {
    const nextParams: Record<string, string> = { tab: activeTab };
    if (selectedCourseId) nextParams.courseId = selectedCourseId;
    if (selectedLessonId) nextParams.lessonId = selectedLessonId;
    setSearchParams(nextParams, { preventScrollReset: true });
    setIsSolvingQuiz(false);
  };

  const handleCloseExam = () => {
    const nextParams: Record<string, string> = { tab: activeTab };
    if (selectedCourseId) nextParams.courseId = selectedCourseId;
    if (activeTab === 'lessons' && selectedLessonId) nextParams.lessonId = selectedLessonId;
    setSearchParams(nextParams);
    setIsSolvingExam(false);
  };

  const storageKey = user?.id ? `lms_completed_lessons_${user.id}` : 'lms_completed_lessons_guest';

  const [localCompletedLessonIds, setLocalCompletedLessonIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const studentId = user?.id || '';
  const { data: watchHistoryData } = useStudentWatchHistory(studentId);

  const backendWatchedLessonIds = React.useMemo(() => {
    if (!watchHistoryData || !Array.isArray(watchHistoryData)) return [];
    const matched = watchHistoryData.find((item) => {
      const cId = typeof item.courseID === 'string' ? item.courseID : item.courseID?._id;
      return cId === selectedCourseId;
    });
    if (!matched || !Array.isArray(matched.watchedLessons)) return [];
    return matched.watchedLessons.map((l) => (typeof l === 'string' ? l : l._id)).filter(Boolean);
  }, [watchHistoryData, selectedCourseId]);

  const completedLessonIds = React.useMemo(() => {
    return Array.from(new Set([...localCompletedLessonIds, ...backendWatchedLessonIds]));
  }, [localCompletedLessonIds, backendWatchedLessonIds]);

  React.useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(completedLessonIds));
    } catch {
      // Ignore storage errors
    }
  }, [completedLessonIds, storageKey]);

  const {
    data: coursesData,
    isLoading: isLoadingCourses,
    isError: isCoursesError,
  } = useStudentCourses();

  const {
    data: lessonsData,
    isLoading: isLoadingLessons,
    isError: isLessonsError,
    refetch: refetchLessons,
  } = useCourseLessons(selectedCourseId);

  const effectiveCourses: Array<{ _id: string; title: string; isPublished?: boolean; grade?: Grade }> = React.useMemo(() => {
    if (!coursesData) return [];
    return coursesData.filter((c) => c.isPublished !== false);
  }, [coursesData]);

  React.useEffect(() => {
    if (effectiveCourses.length > 0 && !selectedCourseId && (activeTab === 'lessons' || activeTab === 'courses' || activeTab === 'quizzes')) {
      const defaultCourseId = effectiveCourses[0]._id;
      const nextParams: Record<string, string> = { tab: activeTab, courseId: defaultCourseId };
      if (selectedLessonId) nextParams.lessonId = selectedLessonId;
      if (selectedQuizId) nextParams.quizId = selectedQuizId;
      if (selectedExamId) nextParams.examId = selectedExamId;
      setSearchParams(nextParams);
    }
  }, [effectiveCourses, selectedCourseId, activeTab, setSearchParams, selectedLessonId, selectedQuizId, selectedExamId]);

  const effectiveLessons = React.useMemo<Lesson[]>(() => {
    return lessonsData || [];
  }, [lessonsData]);

  const sortedLessons = React.useMemo(() => {
    return [...effectiveLessons].sort((a, b) => a.order - b.order);
  }, [effectiveLessons]);

  const totalLessonsCount = sortedLessons.length;
  const completedLessonsCount = sortedLessons.filter((l) => completedLessonIds.includes(l._id)).length;
  const courseProgressPercentage = totalLessonsCount > 0
    ? Math.round((completedLessonsCount / totalLessonsCount) * 100)
    : 0;

  const isLessonsLoadingState = isLoadingLessons && effectiveLessons.length === 0;

  const currentLessonIndex = sortedLessons.findIndex((l) => l._id === selectedLessonId);
  const hasPreviousLesson = currentLessonIndex > 0;
  const hasNextLesson = currentLessonIndex >= 0 && currentLessonIndex < sortedLessons.length - 1;

  const handlePreviousLesson = () => {
    if (hasPreviousLesson) {
      handleSelectLesson(sortedLessons[currentLessonIndex - 1]._id);
    }
  };

  const handleNextLesson = () => {
    if (hasNextLesson) {
      handleSelectLesson(sortedLessons[currentLessonIndex + 1]._id);
    }
  };

  const handleVideoEnded = () => {
    if (selectedLessonId) {
      setLocalCompletedLessonIds((prev) =>
        prev.includes(selectedLessonId) ? prev : [...prev, selectedLessonId]
      );
    }
  };

  const [verifiedUserId, setVerifiedUserId] = useState<string | null>(null);

  const selectedLesson = effectiveLessons.find((l) => l._id === selectedLessonId);
  const isSubscriptionActive =
    user?.role === 'student'
      ? Boolean(isStudentVerified(user?.id) || (user?.id && verifiedUserId === user.id))
      : true;

  return (
    <>
      <RedeemAccessCodeModal
        isOpen={!isSubscriptionActive}
        isMandatory={true}
        onSuccessVerified={() => setVerifiedUserId(user?.id || null)}
        onClose={() => {}}
      />
      <DashboardLayout
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        navItems={studentNavItems}
        subtitle="بوابة الطالب التعليمية"
      >
        {activeTab === 'home' && (
          <StudentHomeView
            user={user}
            isLoadingCourses={isLoadingCourses}
            isCoursesError={isCoursesError}
            effectiveCourses={effectiveCourses}
            onSelectTab={handleSelectTab}
            onSelectCourse={handleSelectCourse}
            totalLessonsCount={totalLessonsCount}
          />
        )}

        {(activeTab === 'courses' || activeTab === 'lessons') && (
          <Suspense fallback={<TabLoadingFallback />}>
            <StudentLessonsView
              courses={effectiveCourses.map((c) => ({ _id: c._id, title: c.title, grade: c.grade }))}
              selectedCourseId={selectedCourseId}
              onSelectCourse={handleSelectCourse}
              totalLessonsCount={totalLessonsCount}
              completedLessonsCount={completedLessonsCount}
              courseProgressPercentage={courseProgressPercentage}
              selectedLessonId={selectedLessonId}
              selectedLesson={selectedLesson}
              onPreviousLesson={handlePreviousLesson}
              onNextLesson={handleNextLesson}
              hasPreviousLesson={hasPreviousLesson}
              hasNextLesson={hasNextLesson}
              onVideoEnded={handleVideoEnded}
              completedLessonIds={completedLessonIds}
              selectedQuizId={selectedQuizId}
              onSelectQuiz={handleSelectQuiz}
              isSolvingQuiz={isSolvingQuiz}
              setIsSolvingQuiz={setIsSolvingQuiz}
              onCloseQuiz={handleCloseQuiz}
              isLessonsLoading={isLessonsLoadingState}
              isLessonsError={isLessonsError}
              effectiveLessons={effectiveLessons}
              sortedLessons={sortedLessons}
              refetchLessons={refetchLessons}
              onSelectLesson={handleSelectLesson}
            />
          </Suspense>
        )}

        {activeTab === 'profile' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <StudentProfileCard />
          </Suspense>
        )}
        {activeTab === 'attendance' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <StudentAttendanceCard />
          </Suspense>
        )}
        {activeTab === 'quizzes' && (
          <Suspense fallback={<TabLoadingFallback />}>
            <StudentAssessmentsView
              selectedCourseId={selectedCourseId}
              selectedExamId={selectedExamId}
              isSolvingExam={isSolvingExam}
              setIsSolvingExam={setIsSolvingExam}
              effectiveCourses={effectiveCourses}
              onSelectCourse={handleSelectCourse}
              onSelectExam={handleSelectExam}
              onBackToExams={handleBackToExams}
              onCloseExam={handleCloseExam}
            />
          </Suspense>
        )}

        {pendingNavAction !== null && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 text-center shadow-xl border border-slate-100 animate-scale-in">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-100">
                <AlertTriangle size={26} />
              </div>
              <h4 className="text-base font-extrabold text-slate-800">
                {isSolvingExam ? 'مغادرة الامتحان' : 'مغادرة الاختبار'}
              </h4>
              <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                {isSolvingExam
                  ? 'أنت تقوم بحل الامتحان الشامل حالياً. هل أنت متأكد أنك تريد المغادرة؟'
                  : 'لديك إجابات لم يتم تسليمها بعد. هل أنت متأكد أنك تريد الخروج؟'}
              </p>

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={() => setPendingNavAction(null)}
                  className="flex-1 py-2.5 rounded-xl bg-[#0D8A82] text-white text-xs font-bold hover:bg-teal-700 transition cursor-pointer shadow-xs"
                >
                  متابعة الحل
                </button>
                <button
                  onClick={() => {
                    const action = pendingNavAction;
                    setPendingNavAction(null);
                    setIsSolvingQuiz(false);
                    setIsSolvingExam(false);
                    action?.();
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition cursor-pointer"
                >
                  الخروج
                </button>
              </div>
            </div>
          </div>
        )}
      </DashboardLayout>
    </>
  );
};

export default StudentDashboard;
