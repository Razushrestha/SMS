export type AdmissionLetter = {
  title: string;
  studentId: string;
  serialNo: number;
  photoUrl: string | null;
  status: string;
  name: string;
  registrationNo: string;
  className: string;
  dateOfBirth: string;
  admissionDate: string;
  birthId: string;
  gender: string;
  religion: string;
  discount: string;
  address: string;
  identificationMark: string;
  bloodGroup: string;
  disease: string;
  caste: string;
  orphan: string;
  osc: string;
  previousSchool: string;
  previousId: string;
  note: string;
  familyName: string;
  siblings: string;
  fatherName: string;
  fatherNationalId: string;
  fatherEducation: string;
  fatherMobile: string;
  fatherOccupation: string;
  fatherProfession: string;
  fatherIncome: string;
  motherName: string;
  motherNationalId: string;
  motherEducation: string;
  motherMobile: string;
  motherOccupation: string;
  motherProfession: string;
  motherIncome: string;
  username: string | null;
  password: string | null;
  passwordNote: string;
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

export function AdmissionLetterDoc({ letter, showPassword }: { letter: AdmissionLetter; showPassword: boolean }) {
  const contact = [letter.institutePhone, letter.instituteWebsite, letter.instituteEmail].filter(Boolean).join(" | ");
  return (
    <article className="al-doc">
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

      <div className="al-top">
        <div className="al-photo">
          {letter.photoUrl ? <img src={letter.photoUrl} alt="" /> : <i className="fa-light fa-user" />}
        </div>
        <div className="al-grid3">
          <Fact label="Serial No" value={String(letter.serialNo)} />
          <Fact label="Date Of Birth" value={letter.dateOfBirth} />
          <Fact label="Date of Admission" value={letter.admissionDate} />
          <Fact label="Registration No" value={letter.registrationNo} />
          <Fact label="Student Birth Form ID / NIC" value={letter.birthId} />
          <Fact label="Discount In Fee" value={letter.discount} />
          <Fact label="Student Name" value={letter.name} />
          <Fact label="Gender" value={letter.gender} />
          <Fact label="Username" value={letter.username} />
          <Fact label="Class" value={letter.className} />
          <Fact label="Religion" value={letter.religion} />
          <Fact label="Password" value={showPassword ? letter.password : ""} />
        </div>
      </div>

      <div className="al-address">
        <Fact label="Address" value={letter.address} />
      </div>

      <div className="al-body">
        <div>
          <Fact label="Any Identification Mark?" value={letter.identificationMark} />
          <Fact label="Blood Group" value={letter.bloodGroup} />
          <Fact label="Disease If Any?" value={letter.disease} />
          <Fact label="Caste" value={letter.caste} />
          <Fact label="Orphan Student" value={letter.orphan} />
          <Fact label="OSC" value={letter.osc} />
          <Fact label="Previous School" value={letter.previousSchool} />
          <Fact label="Previous ID / Board Roll No" value={letter.previousId} />
          <Fact label="Any Additional Note" value={letter.note} />
        </div>
        <div>
          <Fact label="Father Name" value={letter.fatherName} />
          <Fact label="Father National ID" value={letter.fatherNationalId} />
          <Fact label="Education" value={letter.fatherEducation} />
          <Fact label="Mobile No" value={letter.fatherMobile} />
          <Fact label="Occupation" value={letter.fatherOccupation} />
          <Fact label="Profession" value={letter.fatherProfession} />
          <Fact label="Income" value={letter.fatherIncome} />
          <Fact label="Total Siblings" value={letter.siblings} />
          <Fact label="Family" value={letter.familyName} />
        </div>
        <div>
          <Fact label="Mother Name" value={letter.motherName} />
          <Fact label="Mother National ID" value={letter.motherNationalId} />
          <Fact label="Education" value={letter.motherEducation} />
          <Fact label="Mobile No" value={letter.motherMobile} />
          <Fact label="Occupation" value={letter.motherOccupation} />
          <Fact label="Profession" value={letter.motherProfession} />
          <Fact label="Income" value={letter.motherIncome} />
        </div>
        <aside className="al-qr-col">
          <p>Scan QR code to access portal</p>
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
        </aside>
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
