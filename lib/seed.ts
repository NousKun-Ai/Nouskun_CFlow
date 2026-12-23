import { prisma } from './prisma';
import { getTodayIST } from './ist-date';

export async function ensureSeeded() {
  const brandCount = await prisma.brand.count();
  if (brandCount > 0) {
    return;
  }

  console.log('Seeding initial data for NousKūn Brandlabs...');

  // 1. Settings
  await prisma.userSettings.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      workspaceName: 'NousKūn Brandlabs',
      userName: 'Ashwitha Reddy',
      userEmail: 'ashwitha@nouskun.com',
      timezone: 'Asia/Kolkata',
      testMode: true,
    },
  });

  // 2. Initial Brands (seeded with handles and notionUrls blank as requested)
  const nastea = await prisma.brand.create({
    data: {
      slug: 'nastea-rituals',
      name: 'Nastea Rituals',
      handle: '', // kept editable and blank until provided
      notionUrl: '', // kept editable and blank until provided
      instagramConnected: false,
    },
  });

  const baseline = await prisma.brand.create({
    data: {
      slug: 'the-baseline',
      name: 'The Baseline',
      handle: '', // kept editable and blank until provided
      notionUrl: '', // kept editable and blank until provided
      instagramConnected: false,
    },
  });

  const today = getTodayIST();
  // Yesterday, tomorrow, next week in IST
  const todayDate = new Date();
  const yesterdayDate = new Date(todayDate);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const tomorrowDate = new Date(todayDate);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const nextWeekDate = new Date(todayDate);
  nextWeekDate.setDate(nextWeekDate.getDate() + 5);

  const yesterday = getTodayIST(yesterdayDate);
  const tomorrow = getTodayIST(tomorrowDate);
  const nextWeek = getTodayIST(nextWeekDate);

  // 3. To-Do Items (Whiteboard checklist)
  await prisma.todoItem.createMany({
    data: [
      {
        title: 'Review Instagram grid aesthetic for Nastea Rituals matcha launch',
        date: today,
        completed: false,
        isPriority: true,
        order: 1,
      },
      {
        title: 'Approve final reel edit & audio sync for The Baseline movement series',
        date: today,
        completed: false,
        isPriority: true,
        order: 2,
      },
      {
        title: 'Draft aesthetic carousel copy on mindful evening tea rituals',
        date: today,
        completed: false,
        isPriority: false,
        order: 3,
      },
      {
        title: 'Prepare moodboard references for December seasonal drops',
        date: today,
        completed: false,
        isPriority: false,
        order: 4,
      },
      {
        title: 'Morning storyboard alignment with design team',
        date: today,
        completed: true,
        completedAt: new Date(),
        isPriority: false,
        order: 5,
      },
      // Previous day unfinished item to test "Move unfinished checklist items to today"
      {
        title: 'Archive unselected footage from studio shoot',
        date: yesterday,
        completed: false,
        isPriority: false,
        order: 1,
      },
    ],
  });

  // 4. Pending Today Items
  await prisma.pendingAction.createMany({
    data: [
      {
        title: 'Call client: Founder check-in on Nastea ceremonial batch rollout',
        actionType: 'Client Call',
        dueDate: today,
        dueTime: '15:30',
        brandId: nastea.id,
        notes: 'Align on influencer seeding list and packaging close-up angle.',
        isPriority: true,
        completed: false,
      },
      {
        title: 'Get approval: The Baseline athletic static shoot selects',
        actionType: 'Approval',
        dueDate: today,
        dueTime: '17:00',
        brandId: baseline.id,
        notes: 'Brand lead needs high-res color graded previews before 6 PM.',
        link: 'https://drive.google.com',
        isPriority: false,
        completed: false,
      },
      {
        title: 'Design revision: Adjust typography hierarchy on carousel slide 3',
        actionType: 'Design Revision',
        dueDate: yesterday, // Overdue!
        dueTime: '12:00',
        brandId: nastea.id,
        notes: 'Change font size of quote to match aesthetic brand guide.',
        isPriority: false,
        completed: false,
      },
    ],
  });

  // 5. Content Items
  // Content item for Nastea Rituals (Today)
  await prisma.contentItem.create({
    data: {
      brandId: nastea.id,
      title: 'Morning Whisk: The 3-Minute Serenity Ritual',
      format: 'REEL',
      contentPillar: 'Ritual Education',
      plannedDate: today,
      plannedTime: '18:00',
      shootDate: yesterday,
      status: 'READY',
      objective: 'Inspire conscious morning routines while positioning ceremonial matcha as an aesthetic wellness staple.',
      concept: 'ASMR macro close-ups of vibrant green matcha powder, bamboo whisk froth, and warm oat milk pour.',
      openingHook: 'Stop rushing your morning. Here is the 3-minute pause that resets your nervous system.',
      keyMessage: 'Matcha is not just an energy drink—it is an art of mindful presence.',
      callToAction: 'Save this recipe for tomorrow morning and sip intentionally.',
      referencesJson: JSON.stringify([
        {
          id: 'ref-1',
          url: 'https://instagram.com/reel/example-matcha-asmr',
          notes: 'Notice the slow frame-rate, warm golden hour ambient lighting, and natural ceramic textures.',
        },
      ]),
      location: 'Minimalist kitchen island, marble backdrop, warm morning sunlight',
      people: 'Ashwitha (hands only, soft linen cuffs)',
      props: 'Chasen (bamboo whisk), chawan (ceramic bowl), artisanal matcha tin, glass beaker',
      shotList: '1. Spooning jade-green powder (macro 120fps)\n2. Hot water swirl\n3. Whisking into fine microfoam\n4. Oat milk cloud swirl',
      framing: '9:16 vertical, tight depth of field, f/1.8, natural light',
      filmingNotes: 'Capture crisp ASMR audio with wireless lapel mic placed 3 inches from bowl.',
      scriptBreakdownJson: JSON.stringify([
        {
          id: 'sc-1',
          order: 1,
          visual: 'Extreme macro: Sifting vibrant green ceremonial powder into ceramic bowl.',
          dialogue: 'Natural ASMR sound of powder falling, soft breathing.',
          onScreenText: '01 / SIFT FOR SILK',
          editNotes: 'Cut on the beat at 1.8s. Warm tone curve.',
        },
        {
          id: 'sc-2',
          order: 2,
          visual: 'Pouring 80°C water in gentle spiral motion.',
          dialogue: 'Gentle steam hiss.',
          onScreenText: '02 / NEVER BOILING',
          editNotes: 'Add subtle vignette.',
        },
        {
          id: 'sc-3',
          order: 3,
          visual: 'Bamboo chasen whisking in brisk "W" pattern until dense crema forms.',
          dialogue: 'Rhythmic whisking sound.',
          onScreenText: '03 / WHISK THE CREMA',
          editNotes: 'Slight slow-motion speed ramp at 2.4s.',
        },
      ]),
      owner: 'Ashwitha Reddy',
      checklistJson: JSON.stringify([
        { id: 'chk-1', text: 'Color grading matched to pink-tinged warm aesthetic', checked: true },
        { id: 'chk-2', text: 'Audio normalized to -14 LUFS', checked: true },
        { id: 'chk-3', text: 'Cover image frame exported at 1080x1920', checked: true },
      ]),
      feedback: 'Founder loved the sound design. Approved for 6 PM release.',
      approvalNotes: 'Approved by Creative Director & Client on 23 Nov.',
      captionDraft: 'There is a profound difference between consuming caffeine and partaking in a morning ritual.\n\nTake 3 minutes tomorrow morning. No screens, no rush—just the rhythmic swirl of the chasen and the earthy warmth of ceremonial grade matcha.\n\n✨ Tap save to revisit when your routine needs grounding.\n\n#NasteaRituals #MindfulMornings #MatchaCeremony #AestheticWellness',
      captionCta: 'Save for your tomorrow morning ritual ✨',
      mediaUrlsJson: JSON.stringify([
        'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=1200&q=80',
      ]),
    },
  });

  // Content item for The Baseline (Today)
  await prisma.contentItem.create({
    data: {
      brandId: baseline.id,
      title: '5 Foundational Movement Cues for Posture',
      format: 'CAROUSEL',
      contentPillar: 'Foundations',
      plannedDate: today,
      plannedTime: '19:30',
      status: 'NEEDS_APPROVAL',
      objective: 'Educate audience on spine biomechanics and posture correction in everyday sedentary work.',
      concept: 'High-contrast editorial typography with clean anatomy diagrams and human movement forms.',
      openingHook: 'Your back doesn\'t hurt because you\'re sitting. It hurts because of how you\'re anchoring.',
      keyMessage: 'Active posture requires effortless stacking, not rigid tension.',
      callToAction: 'Share this with someone sitting at a desk right now.',
      scriptBreakdownJson: JSON.stringify([
        {
          id: 'sl-1',
          order: 1,
          visual: 'Slide 1: Bold cover with split silhouette and minimalist typography.',
          dialogue: '',
          onScreenText: 'THE 5 POSTURE CUES YOU ACTUALLY NEED.',
          editNotes: 'Clean rose & slate palette.',
        },
        {
          id: 'sl-2',
          order: 2,
          visual: 'Slide 2: Diagram of ribcage over pelvis alignment.',
          dialogue: '',
          onScreenText: '01 / STACK THE CANISTERS\nRibcage stacked squarely over pelvis.',
          editNotes: 'Add soft grid guideline aesthetic.',
        },
        {
          id: 'sl-3',
          order: 3,
          visual: 'Slide 3: Foot tripod pressure illustration.',
          dialogue: '',
          onScreenText: '02 / TRIPOD FOOT CONTACT\nBig toe, pinky toe, heel grounding.',
          editNotes: 'Highlight pressure points.',
        },
      ]),
      checklistJson: JSON.stringify([
        { id: 'cb-1', text: 'Slide dimensions confirmed 1080x1350 (4:5 ratio)', checked: true },
        { id: 'cb-2', text: 'Client sign-off on slide 4 wording', checked: false },
      ]),
      captionDraft: 'Posture is not a static pose you freeze in. It is dynamic readiness.\n\nSwipe through for 5 structural adjustments you can test right at your workstation today.\n\nDrop a ⚡ if cue #3 surprised you.\n\n#TheBaseline #MovementScience #PostureFix #MindfulMobility',
      captionCta: 'Save & send to your desk partner ⚡',
      mediaUrlsJson: JSON.stringify([
        'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1200&q=80',
      ]),
    },
  });

  // Upcoming items for future calendar display
  await prisma.contentItem.create({
    data: {
      brandId: nastea.id,
      title: 'Ceremonial Grade vs Culinary: The Real Test',
      format: 'REEL',
      contentPillar: 'Education',
      plannedDate: nextWeek,
      plannedTime: '17:00',
      status: 'IDEA',
      objective: 'Demystify shade-grown tea leaves.',
      captionDraft: 'Ever wonder why some matcha is neon green and some is dull olive? Let’s break down harvest timing.',
    },
  });

  console.log('Seeding completed successfully!');
}

if (process.argv[1]?.includes('seed')) {
  ensureSeeded()
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
