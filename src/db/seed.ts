import crypto from 'crypto';
import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  campaignCategories,
  campaignDocuments,
  campaignMilestones,
  campaignUpdates,
  campaigns,
  donationReceipts,
  donations,
  donorProfiles,
  institutions,
  paymentTransactions,
  profiles,
  studentProfiles,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const [{ value: catCount }] = await db.select({ value: count() }).from(campaignCategories);
  if (Number(catCount) > 0) {
    return;
  }

  // 1. Categories
  const insertedCategories = await db
    .insert(campaignCategories)
    .values([
      {
        slug: 'education',
        name: 'Education',
        description: 'Tuition support, final-year capstones, textbooks, and essential academic resources.',
        displayOrder: 1,
      },
      {
        slug: 'innovation',
        name: 'Innovation',
        description: 'Engineering prototypes, hardware builds, agricultural tech, and campus maker projects.',
        displayOrder: 2,
      },
      {
        slug: 'research',
        name: 'Research',
        description: 'Clean energy, biomedical devices, lab instrumentation, and peer-reviewed studies.',
        displayOrder: 3,
      },
      {
        slug: 'competitions',
        name: 'Competitions',
        description: 'International robotics challenges, hackathons, and student aerospace teams.',
        displayOrder: 4,
      },
      {
        slug: 'entrepreneurship',
        name: 'Entrepreneurship',
        description: 'Early-stage student ventures, campus fabrication kits, and social enterprises.',
        displayOrder: 5,
      },
      {
        slug: 'emergency-support',
        name: 'Emergency Support',
        description: 'Verified urgent educational needs, device replacement, and continuity grants.',
        displayOrder: 6,
      },
    ])
    .returning();

  const catMap = new Map(insertedCategories.map((c) => [c.slug, c.id]));

  // 2. Institutions
  const insertedInstitutions = await db
    .insert(institutions)
    .values([
      {
        name: 'Indian Institute of Technology Delhi',
        shortName: 'IIT Delhi',
        city: 'New Delhi',
        state: 'Delhi',
        country: 'India',
        website: 'https://home.iitd.ac.in',
        verified: true,
      },
      {
        name: 'COEP Technological University',
        shortName: 'COEP Pune',
        city: 'Pune',
        state: 'Maharashtra',
        country: 'India',
        website: 'https://www.coep.org.in',
        verified: true,
      },
      {
        name: 'Indian Institute of Science Bengaluru',
        shortName: 'IISc Bengaluru',
        city: 'Bengaluru',
        state: 'Karnataka',
        country: 'India',
        website: 'https://iisc.ac.in',
        verified: true,
      },
      {
        name: 'National Institute of Technology Tiruchirappalli',
        shortName: 'NIT Trichy',
        city: 'Tiruchirappalli',
        state: 'Tamil Nadu',
        country: 'India',
        website: 'https://www.nitt.edu',
        verified: true,
      },
      {
        name: 'BITS Pilani',
        shortName: 'BITS Pilani',
        city: 'Pilani',
        state: 'Rajasthan',
        country: 'India',
        website: 'https://www.bits-pilani.ac.in',
        verified: true,
      },
    ])
    .returning();

  const instMap = new Map(insertedInstitutions.map((i) => [i.shortName, i.id]));

  // 3. Seed Demo Student Profiles & Alumni Donor Profiles
  const demoProfiles = await db
    .insert(profiles)
    .values([
      {
        uid: 'demo-student-aarav',
        email: 'aarav.demo@campuscause.example',
        fullName: 'Aarav Kulkarni',
        role: 'student',
        emailVerified: true,
      },
      {
        uid: 'demo-student-meera',
        email: 'meera.demo@campuscause.example',
        fullName: 'Meera Deshmukh',
        role: 'student',
        emailVerified: true,
      },
      {
        uid: 'demo-student-drishti',
        email: 'drishti.demo@campuscause.example',
        fullName: 'Drishti Nair',
        role: 'student',
        emailVerified: true,
      },
      {
        uid: 'demo-student-rohan',
        email: 'rohan.demo@campuscause.example',
        fullName: 'Rohan Chatterjee',
        role: 'student',
        emailVerified: true,
      },
      {
        uid: 'demo-student-ananya',
        email: 'ananya.demo@campuscause.example',
        fullName: 'Ananya Sharma',
        role: 'student',
        emailVerified: true,
      },
      {
        uid: 'demo-student-sneha',
        email: 'sneha.demo@campuscause.example',
        fullName: 'Sneha Joshi',
        role: 'student',
        emailVerified: true,
      },
      {
        uid: 'demo-donor-vikram',
        email: 'vikram.alumni@campuscause.example',
        fullName: 'Vikramaditya Rao',
        role: 'donor',
        emailVerified: true,
      },
      {
        uid: 'demo-donor-kavita',
        email: 'kavita.alumni@campuscause.example',
        fullName: 'Kavita Menon',
        role: 'donor',
        emailVerified: true,
      },
    ])
    .returning();

  const pMap = new Map(demoProfiles.map((p) => [p.uid, p.id]));

  await db.insert(donorProfiles).values([
    {
      profileId: pMap.get('demo-donor-vikram')!,
      donorType: 'alumni',
      graduationYear: '2014',
      almaMater: 'IIT Delhi',
      city: 'Bengaluru',
    },
    {
      profileId: pMap.get('demo-donor-kavita')!,
      donorType: 'alumni',
      graduationYear: '2017',
      almaMater: 'COEP Pune',
      city: 'Pune',
    },
  ]);

  const insertedStudents = await db
    .insert(studentProfiles)
    .values([
      {
        profileId: pMap.get('demo-student-aarav')!,
        institutionId: instMap.get('IIT Delhi')!,
        institutionName: 'Indian Institute of Technology Delhi',
        course: 'B.Tech Mechanical Engineering',
        department: 'Mechanical & Mechatronics',
        academicYear: '4th Year',
        studentIdNumber: 'DEMO-IITD-2023-412',
        city: 'New Delhi',
        state: 'Delhi',
        bio: 'Building low-cost autonomous agricultural sensors and field robotics for smallholder farmers.',
        verificationStatus: 'verified',
      },
      {
        profileId: pMap.get('demo-student-meera')!,
        institutionId: instMap.get('COEP Pune')!,
        institutionName: 'COEP Technological University',
        course: 'B.Tech Robotics & Automation',
        department: 'Instrumentation & Control',
        academicYear: '3rd Year',
        studentIdNumber: 'DEMO-COEP-2024-118',
        city: 'Pune',
        state: 'Maharashtra',
        bio: 'Team Lead for Student Rover Robotics Squadron preparing for the International Rover Challenge.',
        verificationStatus: 'verified',
      },
      {
        profileId: pMap.get('demo-student-drishti')!,
        institutionId: instMap.get('IISc Bengaluru')!,
        institutionName: 'Indian Institute of Science Bengaluru',
        course: 'M.Tech Sustainable Energy',
        department: 'Interdisciplinary Centre for Energy Research',
        academicYear: '2nd Year',
        studentIdNumber: 'DEMO-IISC-2025-089',
        city: 'Bengaluru',
        state: 'Karnataka',
        bio: 'Researching semi-transparent perovskite solar glazing for campus buildings.',
        verificationStatus: 'verified',
      },
      {
        profileId: pMap.get('demo-student-rohan')!,
        institutionId: instMap.get('NIT Trichy')!,
        institutionName: 'National Institute of Technology Tiruchirappalli',
        course: 'B.Tech Biomedical & Electronics',
        department: 'Electronics & Communication',
        academicYear: '4th Year',
        studentIdNumber: 'DEMO-NITT-2023-204',
        city: 'Tiruchirappalli',
        state: 'Tamil Nadu',
        bio: 'Designing open-hardware respiratory monitoring units for rural clinics.',
        verificationStatus: 'verified',
      },
      {
        profileId: pMap.get('demo-student-ananya')!,
        institutionId: instMap.get('BITS Pilani')!,
        institutionName: 'BITS Pilani',
        course: 'B.E. Electrical & Electronics',
        department: 'Embedded Systems Lab',
        academicYear: '3rd Year',
        studentIdNumber: 'DEMO-BITS-2024-507',
        city: 'Pilani',
        state: 'Rajasthan',
        bio: 'Co-founder of a student hardware collective building affordable lab test benches.',
        verificationStatus: 'verified',
      },
      {
        profileId: pMap.get('demo-student-sneha')!,
        institutionId: instMap.get('COEP Pune')!,
        institutionName: 'COEP Technological University',
        course: 'B.Tech Environmental Engineering',
        department: 'Civil & Environmental',
        academicYear: 'Class of 2026',
        studentIdNumber: 'DEMO-COEP-2022-091',
        city: 'Pune',
        state: 'Maharashtra',
        bio: 'Graduated engineer who deployed solar water filtration units in Maharashtra.',
        verificationStatus: 'verified',
      },
    ])
    .returning();

  const sMap = new Map(insertedStudents.map((s) => [s.studentIdNumber, s.id]));

  // 4. Demo Campaigns
  const demoCampaigns = await db
    .insert(campaigns)
    .values([
      {
        slug: 'agribot-solar-field-rover',
        studentProfileId: sMap.get('DEMO-IITD-2023-412')!,
        categoryId: catMap.get('innovation')!,
        institutionId: instMap.get('IIT Delhi')!,
        title: 'Engineering Student Building an Affordable Agricultural Robot',
        shortDescription:
          'AgriBot 2.0 is a solar-powered autonomous rover measuring soil moisture and micro-nutrient health for smallholder farms under ₹25,000.',
        detailedStory:
          'Smallholder farmers across northern India often lose 18–25% of seasonal yield due to delayed irrigation and uneven fertilizer application. Commercial soil-testing rovers cost upwards of ₹4,00,000, placing them out of reach.\n\nOver the past two semesters in the IIT Delhi Mechanical Workshop, I designed AgriBot 2.0—a lightweight aluminum frame powered by a 40W monocrystalline solar array and open-source soil conductivity probes. Our bench tests confirm 6 hours of continuous autonomous row traversal.\n\nWith your contribution, we will fabricate the ruggedized field chassis, calibrate four industrial NPK & moisture sensors, and conduct a 30-day pilot with five farming cooperatives near Sonipat.',
        reasonForFundraising:
          'Procurement of waterproof soil probes, brushless hub motors, LiFePO4 battery pack, and CNC aluminum fabrication.',
        coverImageUrl: '/src/assets/images/campaign_agri_robot_1797513383230.jpg',
        targetAmountInr: 185000,
        raisedAmountInr: 142500,
        processedAmountInr: 142500,
        disbursedAmountInr: 95000,
        supporterCount: 48,
        status: 'active',
        verificationBadge: true,
        location: 'New Delhi, Delhi',
        estimatedCompletionDate: '2027-04-15',
        deadlineDate: '2027-02-28',
        budgetBreakdown: [
          { item: 'Industrial Soil Moisture & NPK Sensors (x4)', amountInr: 62000, notes: 'IP68 calibrated probes' },
          { item: '40W Solar Panel & LiFePO4 Battery System', amountInr: 38000, notes: 'MPPT charge controller included' },
          { item: 'CNC Aluminum Frame & All-Terrain Drive Motors', amountInr: 55000, notes: 'Campus machine shop quote' },
          { item: 'Field Pilot & Open-Source Documentation', amountInr: 30000, notes: '5 cooperative trial plots' },
        ],
        isDemoData: true,
        isFeatured: true,
        isSuccessStory: false,
      },
      {
        slug: 'international-robotics-competition-rover',
        studentProfileId: sMap.get('DEMO-COEP-2024-118')!,
        categoryId: catMap.get('competitions')!,
        institutionId: instMap.get('COEP Pune')!,
        title: 'Funding for an International Robotics Competition',
        shortDescription:
          'Supporting our 12-student engineering team to ship and test our 6-DOF robotic arm rover at the International Rover Challenge.',
        detailedStory:
          'Team Cougar has qualified among the top 18 collegiate robotics squads globally for the upcoming International Rover Challenge. Our students built a carbon-fiber 6-DOF robotic manipulator capable of autonomous valve turning and soil sample caching.\n\nWhile our university covers workshop space, international freight crating, brushless harmonic drives, and competition registration fees remain our biggest hurdle. Every rupee goes directly toward competition hardware and safe transport.',
        reasonForFundraising:
          'Harmonic drive actuators, carbon-fiber arm links, competition registration, and international air-freight crating.',
        coverImageUrl: '/src/assets/images/campaign_robotics_team_1797513381447.jpg',
        targetAmountInr: 320000,
        raisedAmountInr: 218000,
        processedAmountInr: 218000,
        disbursedAmountInr: 140000,
        supporterCount: 64,
        status: 'active',
        verificationBadge: true,
        location: 'Pune, Maharashtra',
        estimatedCompletionDate: '2027-05-20',
        deadlineDate: '2027-03-10',
        budgetBreakdown: [
          { item: 'Precision Harmonic Drive Actuators', amountInr: 125000 },
          { item: 'Carbon-Fiber Tube & CNC End-Effector', amountInr: 70000 },
          { item: 'Competition Registration & Safety Compliance', amountInr: 65000 },
          { item: 'Custom Foam Crate & Air Freight', amountInr: 60000 },
        ],
        isDemoData: true,
        isFeatured: true,
        isSuccessStory: false,
      },
      {
        slug: 'clean-energy-perovskite-solar-research',
        studentProfileId: sMap.get('DEMO-IISC-2025-089')!,
        categoryId: catMap.get('research')!,
        institutionId: instMap.get('IISc Bengaluru')!,
        title: "Supporting a Student's Research on Clean Energy",
        shortDescription:
          'Developing semi-transparent perovskite photovoltaic glass panels capable of turning campus windows into clean micro-generators.',
        detailedStory:
          'Urban university campuses have vast glass facades that generate heat instead of electricity. My M.Tech thesis investigates halide perovskite thin-film formulations that maintain 45% visible light transparency while converting ultraviolet and near-infrared spectra into clean power.\n\nTo validate long-term thermal stability before submitting to the IEEE Photovoltaics conference, I need specialized encapsulation substrates and UV-Vis optical characterization consumables.',
        reasonForFundraising:
          'FTO glass substrates, precursor chemical reagents, vacuum encapsulation materials, and conference publication fees.',
        coverImageUrl: '/src/assets/images/campaign_clean_energy_1797513382999.jpg',
        targetAmountInr: 250000,
        raisedAmountInr: 195000,
        processedAmountInr: 195000,
        disbursedAmountInr: 120000,
        supporterCount: 53,
        status: 'active',
        verificationBadge: true,
        location: 'Bengaluru, Karnataka',
        estimatedCompletionDate: '2027-06-01',
        deadlineDate: '2027-03-25',
        budgetBreakdown: [
          { item: 'FTO Coated Conductive Glass Substrates', amountInr: 85000 },
          { item: 'Perovskite Precursors & Inert Glovebox Gas', amountInr: 75000 },
          { item: 'UV-Encapsulation & Outdoor Aging Rig', amountInr: 55000 },
          { item: 'Open-Access Peer Review & Testing', amountInr: 35000 },
        ],
        isDemoData: true,
        isFeatured: true,
        isSuccessStory: false,
      },
      {
        slug: 'final-year-respiratory-monitor-project',
        studentProfileId: sMap.get('DEMO-NITT-2023-204')!,
        categoryId: catMap.get('education')!,
        institutionId: instMap.get('NIT Trichy')!,
        title: 'Helping a Student Complete Their Final-Year Project',
        shortDescription:
          'OpenBreath is an open-hardware portable respiratory & SpO2 monitor built for primary health centres at one-tenth the commercial cost.',
        detailedStory:
          'During an internship at a district health centre, I saw clinicians relying on manual stopwatch counts when portable respiratory monitors were out of service. My final-year engineering capstone creates an open-source, battery-backed respiratory flow and pulse-oximetry monitor using medical-grade MEMS pressure sensors.\n\nFunding covers 4-layer medical PCB fabrication, sterile airflow manifolds, OLED displays, and calibration against hospital reference analyzers.',
        reasonForFundraising:
          'Medical-grade differential pressure sensors, 4-layer PCB assembly, 3D-printed enclosures, and lab calibration.',
        coverImageUrl: '/src/assets/images/campaign_medical_prototype_1797513383386.jpg',
        targetAmountInr: 95000,
        raisedAmountInr: 68500,
        processedAmountInr: 68500,
        disbursedAmountInr: 45000,
        supporterCount: 31,
        status: 'active',
        verificationBadge: true,
        location: 'Tiruchirappalli, Tamil Nadu',
        estimatedCompletionDate: '2027-03-30',
        deadlineDate: '2027-02-15',
        budgetBreakdown: [
          { item: 'Sensirion Medical Flow Sensors (x6)', amountInr: 32000 },
          { item: '4-Layer PCB Fabrication & SMD Assembly', amountInr: 28000 },
          { item: 'Medical-Grade Enclosures & Tubing', amountInr: 20000 },
          { item: 'Clinical Reference Calibration Testing', amountInr: 15000 },
        ],
        isDemoData: true,
        isFeatured: true,
        isSuccessStory: false,
      },
      {
        slug: 'research-team-learning-equipment-fund',
        studentProfileId: sMap.get('DEMO-BITS-2024-507')!,
        categoryId: catMap.get('entrepreneurship')!,
        institutionId: instMap.get('BITS Pilani')!,
        title: 'Funding Advanced Learning Equipment for a Research Team',
        shortDescription:
          'Equipping our student-run open electronics studio with shared oscilloscopes, logic analyzers, and modular power supplies.',
        detailedStory:
          'Every semester, over 80 first- and second-year students want to build hardware projects outside standard lab hours, yet shared benchtop equipment is bottlenecked. Our student maker collective is establishing an evening-access electronics workbench with 4 mixed-signal oscilloscopes, ESD soldering stations, and modular DC supplies.',
        reasonForFundraising:
          'Acquisition of shared digital oscilloscopes, ESD rework stations, and student starter component kits.',
        coverImageUrl: '/src/assets/images/hero_campus_innovation_1797513382733.jpg',
        targetAmountInr: 140000,
        raisedAmountInr: 54000,
        processedAmountInr: 54000,
        disbursedAmountInr: 0,
        supporterCount: 19,
        status: 'active',
        verificationBadge: true,
        location: 'Pilani, Rajasthan',
        estimatedCompletionDate: '2027-05-01',
        deadlineDate: '2027-04-01',
        budgetBreakdown: [
          { item: '100MHz 4-Channel Oscilloscopes (x2)', amountInr: 76000 },
          { item: 'ESD Soldering & Hot-Air Rework Stations', amountInr: 34000 },
          { item: 'Shared Component Library for 80 Students', amountInr: 30000 },
        ],
        isDemoData: true,
        isFeatured: false,
        isSuccessStory: false,
      },
      {
        slug: 'sunwater-solar-filtration-success-story',
        studentProfileId: sMap.get('DEMO-COEP-2022-091')!,
        categoryId: catMap.get('education')!,
        institutionId: instMap.get('COEP Pune')!,
        title: 'SunWater Tech: Solar Water Filtration Unit for Rural Hostels',
        shortDescription:
          'Completed student engineering project delivering 1,200 liters/day of UV-purified drinking water using off-grid solar power.',
        detailedStory:
          'Funded in full by 72 alumni and individual supporters, our final-year environmental engineering team built and commissioned two off-grid solar ultrafiltration skids. Both units now supply clean drinking water to two rural residential schools in Satara district, with water-quality logs verified monthly.',
        reasonForFundraising:
          'Dual solar arrays, stainless membrane housings, UV-C sterilizer chambers, and rural installation.',
        coverImageUrl: '/src/assets/images/story_alumni_outcome_1797513383403.jpg',
        targetAmountInr: 160000,
        raisedAmountInr: 160000,
        processedAmountInr: 160000,
        disbursedAmountInr: 160000,
        supporterCount: 72,
        status: 'completed',
        verificationBadge: true,
        location: 'Pune, Maharashtra',
        estimatedCompletionDate: '2026-08-30',
        deadlineDate: '2026-07-15',
        budgetBreakdown: [
          { item: 'Dual 330W Solar Array & Pump Skid', amountInr: 72000 },
          { item: 'Ultrafiltration & UV-C Sterilizer', amountInr: 58000 },
          { item: 'Field Commissioning & Lab Potability Audit', amountInr: 30000 },
        ],
        isDemoData: true,
        isFeatured: false,
        isSuccessStory: true,
        outcomeSummary:
          'Delivered 2 operational solar filtration units serving 420 hostel students daily; published open-source maintenance manual.',
      },
    ])
    .returning();

  const cMap = new Map(demoCampaigns.map((c) => [c.slug, c]));

  // 5. Milestones, Documents, Updates for each campaign
  const agri = cMap.get('agribot-solar-field-rover')!;
  const rover = cMap.get('international-robotics-competition-rover')!;
  const solar = cMap.get('clean-energy-perovskite-solar-research')!;
  const med = cMap.get('final-year-respiratory-monitor-project')!;
  const lab = cMap.get('research-team-learning-equipment-fund')!;
  const sun = cMap.get('sunwater-solar-filtration-success-story')!;

  await db.insert(campaignMilestones).values([
    {
      campaignId: agri.id,
      title: 'Frame Fabrication & Drive Train Assembly',
      description: 'Complete CNC aluminum chassis and brushless wheel integration.',
      targetAmountInr: 55000,
      status: 'completed',
      completedAt: new Date('2026-11-10'),
      displayOrder: 1,
    },
    {
      campaignId: agri.id,
      title: 'Solar Array & Calibrated Soil Probes',
      description: 'Integrate MPPT solar charging and IP68 NPK/moisture probe bank.',
      targetAmountInr: 120000,
      status: 'in_progress',
      displayOrder: 2,
    },
    {
      campaignId: agri.id,
      title: '30-Day Cooperative Field Validation',
      description: 'Deploy rover across 5 trial plots and publish open hardware files.',
      targetAmountInr: 185000,
      status: 'upcoming',
      displayOrder: 3,
    },
    {
      campaignId: rover.id,
      title: '6-DOF Robotic Arm CAD & Bench Assembly',
      description: 'Fabricate carbon links and test inverse kinematics controller.',
      targetAmountInr: 125000,
      status: 'completed',
      completedAt: new Date('2026-11-28'),
      displayOrder: 1,
    },
    {
      campaignId: rover.id,
      title: 'Competition Freight & Desert Field Trials',
      description: 'Pack shock-mounted flight case and run full mission simulations.',
      targetAmountInr: 320000,
      status: 'in_progress',
      displayOrder: 2,
    },
    {
      campaignId: solar.id,
      title: 'FTO Glass Synthesis & Optical Testing',
      description: 'Deposit uniform perovskite layer and measure transparency spectrum.',
      targetAmountInr: 140000,
      status: 'completed',
      completedAt: new Date('2026-12-01'),
      displayOrder: 1,
    },
    {
      campaignId: med.id,
      title: '4-Layer PCB Prototype & Firmware',
      description: 'Assemble custom acquisition board and OLED respiratory waveform.',
      targetAmountInr: 60000,
      status: 'completed',
      completedAt: new Date('2026-12-04'),
      displayOrder: 1,
    },
    {
      campaignId: lab.id,
      title: 'First Benchtop Oscilloscope Delivery',
      description: 'Commission two shared workbenches for evening student access.',
      targetAmountInr: 80000,
      status: 'in_progress',
      displayOrder: 1,
    },
    {
      campaignId: sun.id,
      title: 'Unit Commissioning & Potability Certification',
      description: 'Completed NABL water quality testing and handed over to hostel wardens.',
      targetAmountInr: 160000,
      status: 'completed',
      completedAt: new Date('2026-08-25'),
      displayOrder: 1,
    },
  ]);

  await db.insert(campaignDocuments).values([
    {
      campaignId: agri.id,
      docType: 'student_id',
      fileName: 'iitd_student_id_verified.pdf',
      mimeType: 'application/pdf',
      fileSize: 245000,
      fileUrl: '#verified-document-record',
      verifiedByAdmin: true,
    },
    {
      campaignId: agri.id,
      docType: 'bonafide_certificate',
      fileName: 'mechanical_dept_bonafide_letter.pdf',
      mimeType: 'application/pdf',
      fileSize: 318000,
      fileUrl: '#verified-document-record',
      verifiedByAdmin: true,
    },
    {
      campaignId: rover.id,
      docType: 'bonafide_certificate',
      fileName: 'coep_team_cougar_endorsement.pdf',
      mimeType: 'application/pdf',
      fileSize: 412000,
      fileUrl: '#verified-document-record',
      verifiedByAdmin: true,
    },
    {
      campaignId: solar.id,
      docType: 'proposal',
      fileName: 'perovskite_glazing_research_abstract.pdf',
      mimeType: 'application/pdf',
      fileSize: 520000,
      fileUrl: '#verified-document-record',
      verifiedByAdmin: true,
    },
    {
      campaignId: med.id,
      docType: 'student_id',
      fileName: 'nitt_bonafide_and_id.pdf',
      mimeType: 'application/pdf',
      fileSize: 280000,
      fileUrl: '#verified-document-record',
      verifiedByAdmin: true,
    },
  ]);

  await db.insert(campaignUpdates).values([
    {
      campaignId: agri.id,
      authorProfileId: pMap.get('demo-student-aarav')!,
      updateType: 'equipment_purchased',
      title: 'Solar panel array and MPPT controller arrived',
      content:
        'Received the 40W monocrystalline solar panel and weatherproof MPPT charge controller today. Initial outdoor charging efficiency hit 84% under winter sun.',
    },
    {
      campaignId: agri.id,
      authorProfileId: pMap.get('demo-student-aarav')!,
      updateType: 'prototype_completed',
      title: 'Indoor soil bed telemetry calibrated',
      content:
        'Completed 72-hour continuous moisture probe logging inside the workshop soil testbed. Drift remained under 1.8%.',
    },
    {
      campaignId: rover.id,
      authorProfileId: pMap.get('demo-student-meera')!,
      updateType: 'prototype_completed',
      title: '6-DOF manipulator passed 4kg payload lift test',
      content:
        'Our carbon-fiber arm successfully lifted and positioned a 4kg mock equipment module during weekend lab verification.',
    },
    {
      campaignId: sun.id,
      authorProfileId: pMap.get('demo-student-sneha')!,
      updateType: 'project_started',
      title: 'Both solar filtration units live in Satara hostels',
      content:
        'Commissioning complete! Both residential schools now have continuous UV-filtered drinking water powered entirely off-grid.',
    },
  ]);

  // 6. Demo Donations & Receipts
  const demoDonations = await db
    .insert(donations)
    .values([
      {
        campaignId: agri.id,
        donorProfileId: pMap.get('demo-donor-vikram')!,
        donorDisplayName: 'Vikramaditya Rao (Alumni ’14)',
        donorEmail: 'vikram.alumni@campuscause.example',
        amountInr: 15000,
        isAnonymous: false,
        message: 'Great practical engineering for smallholder farms. Keep documenting open-source!',
        status: 'captured',
        isDemoData: true,
      },
      {
        campaignId: agri.id,
        donorProfileId: pMap.get('demo-donor-kavita')!,
        donorDisplayName: 'Anonymous Supporter',
        donorEmail: 'kavita.alumni@campuscause.example',
        amountInr: 5000,
        isAnonymous: true,
        message: 'Wishing your team a smooth cooperative field trial.',
        status: 'captured',
        isDemoData: true,
      },
      {
        campaignId: rover.id,
        donorProfileId: pMap.get('demo-donor-kavita')!,
        donorDisplayName: 'Kavita Menon (Alumni ’17)',
        donorEmail: 'kavita.alumni@campuscause.example',
        amountInr: 25000,
        isAnonymous: false,
        message: 'Proud to see COEP robotics competing internationally again!',
        status: 'captured',
        isDemoData: true,
      },
      {
        campaignId: solar.id,
        donorProfileId: pMap.get('demo-donor-vikram')!,
        donorDisplayName: 'Vikramaditya Rao (Alumni ’14)',
        donorEmail: 'vikram.alumni@campuscause.example',
        amountInr: 10000,
        isAnonymous: false,
        message: 'Clean energy research starts on campus benches like yours.',
        status: 'captured',
        isDemoData: true,
      },
    ])
    .returning();

  for (const d of demoDonations) {
    const orderId = `order_demo_${d.id}_${crypto.randomBytes(4).toString('hex')}`;
    const paymentId = `pay_demo_${d.id}_${crypto.randomBytes(4).toString('hex')}`;
    await db.insert(paymentTransactions).values({
      donationId: d.id,
      provider: 'razorpay_test',
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      razorpaySignatureVerified: true,
      idempotencyKey: `demo-seed-${d.id}`,
      amountPaise: d.amountInr * 100,
      currency: 'INR',
      status: 'captured',
      rawWebhookVerified: true,
    });
    await db.insert(donationReceipts).values({
      donationId: d.id,
      receiptNumber: `CC-DEMO-${new Date().getFullYear()}-${String(d.id).padStart(5, '0')}`,
      donorName: d.donorDisplayName,
      campaignTitle:
        demoCampaigns.find((c) => c.id === d.campaignId)?.title || 'CampusCause Campaign',
      amountInr: d.amountInr,
      verificationHash: crypto
        .createHash('sha256')
        .update(`${orderId}|${paymentId}`)
        .digest('hex')
        .slice(0, 16),
    });
  }

  // Ensure initial admin email profile is seeded as admin if not present yet
  const existingAdmin = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, 'pallavitodakar38@gmail.com'))
    .limit(1);
  if (!existingAdmin[0]) {
    await db.insert(profiles).values({
      uid: 'admin-bootstrap-pending',
      email: 'pallavitodakar38@gmail.com',
      fullName: 'CampusCause Administrator',
      role: 'admin',
      emailVerified: true,
    });
  }
}
