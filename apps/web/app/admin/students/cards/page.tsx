import { redirect } from "next/navigation";

export default function StudentCardsRedirect() {
  redirect("/admin/administration/id-cards/generate");
}
