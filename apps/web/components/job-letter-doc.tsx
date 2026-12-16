import { StaffAvatar } from "@/components/staff-avatar";

export type JobLetter = {
  title: string;
  employeeId: string;
  serialNo: number;
  photoUrl: string | null;
  status: string;
  name: string;
  staffCode: string;
  designation: string;
  fatherOrHusband: string;
  fatherOrHusbandRelation?: string;
  nationalId: string;
  monthlySalary: string;
  joiningDate: string;
  dateOfBirth: string;
  gender: string;
  religion: string;
  bloodGroup: string;
  experience: string;
  education: string;
  phone: string;
  email: string;
  address: string;
  username: string | null;
  password: string | null;
  passwordNote: string;
  loginUrl: string;
  webQrDataUrl: string | null;
  androidQrDataUrl: string | null;
  iosQrDataUrl: string | null;
  instituteName: string;
  institutePhone: string;
  instituteLogo: string | null;
  instituteWebsite: string;
  instituteEmail: string;
  instituteTagline: string;
  rules: string;
};

function Fact({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="al-fact">
      <span>{label}</span>
      <strong>{value?.trim() ? value : "\u00a0"}</strong>
    </div>
  );
}

export function JobLetterDoc({ letter, showPassword }: { letter: JobLetter; showPassword: boolean }) {
  const contact = [letter.institutePhone, letter.instituteWebsite, letter.instituteEmail].filter(Boolean).join(" | ");
  return (
    <article className="al-doc jl-doc">
      <header className="al-head">
        {letter.instituteLogo ? (
          <img src={letter.instituteLogo} alt="" />
        ) : (
          <span className="al-logo-fallback"><i className="fa-solid fa-graduation-cap" /></span>
        )}
        <h2>{letter.instituteName || "NEPATRONIX SMS"}</h2>
        {letter.instituteTagline ? <p className="al-tagline">“{letter.instituteTagline}”</p> : null}
        {contact ? <p className="al-contact">{contact}</p> : null}
        <h1>{letter.title}</h1>
      </header>

      <div className="jl-top">
        <div className="jl-photo">
          <StaffAvatar src={letter.photoUrl} name={letter.name} />
        </div>
        <div className="al-grid3">
          <Fact label="Serial No" value={letter.serialNo.toLocaleString("en-US")} />
          <Fact label="National ID" value={letter.nationalId} />
          <Fact label="Date of Joining" value={letter.joiningDate} />
          <Fact label="Registration/ID" value={letter.staffCode} />
          <Fact label="Employee Role" value={letter.designation} />
          <Fact label="Username" value={letter.username} />
          <Fact label="Name of Employee" value={letter.name} />
          <Fact label="Monthly Salary" value={letter.monthlySalary} />
          <Fact label="Password" value={showPassword ? letter.password : ""} />
          <Fact label={letter.fatherOrHusbandRelation === "husband" ? "Husband Name" : letter.fatherOrHusbandRelation === "father" ? "Father Name" : "Father or Husband Name"} value={letter.fatherOrHusband} />
        </div>
      </div>

      <div className="jl-mid">
        <Fact label="Home Address" value={letter.address} />
        <aside className="jl-qr">
          <p>Scan QR code to access portal</p>
          <div>
            {letter.webQrDataUrl ? (
              <figure>
                <img src={letter.webQrDataUrl} alt="Web portal QR" />
                <figcaption>Web Portal</figcaption>
              </figure>
            ) : null}
            {letter.androidQrDataUrl ? (
              <figure>
                <img src={letter.androidQrDataUrl} alt="Android app QR" />
                <figcaption>Android App</figcaption>
              </figure>
            ) : null}
            {letter.iosQrDataUrl ? (
              <figure>
                <img src={letter.iosQrDataUrl} alt="iOS app QR" />
                <figcaption>iOS App</figcaption>
              </figure>
            ) : null}
          </div>
        </aside>
      </div>

      <div className="al-grid3 jl-facts">
        <Fact label="Date of Birth" value={letter.dateOfBirth} />
        <Fact label="Blood Group" value={letter.bloodGroup} />
        <Fact label="Education" value={letter.education} />
        <Fact label="Gender" value={letter.gender} />
        <Fact label="Experience" value={letter.experience} />
        <Fact label="Mobile No" value={letter.phone} />
        <Fact label="Religion" value={letter.religion} />
        <div />
        <Fact label="Email Address" value={letter.email} />
      </div>

      <section className="al-rules">
        <h3>Rules And Regulations:</h3>
        <pre>{letter.rules}</pre>
      </section>

      <footer className="al-sign">
        <span>Signature of Authority ______________________</span>
        <span>Institute Stamp ______________________</span>
      </footer>
    </article>
  );
}
