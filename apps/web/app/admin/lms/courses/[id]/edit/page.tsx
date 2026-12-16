"use client";

import { use } from "react";
import { LmsCourseForm } from "@/components/lms-course-form";

export default function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <LmsCourseForm courseId={id} />;
}
