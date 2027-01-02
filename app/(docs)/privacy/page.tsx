import { Watched } from '../../../components/watched';
import { docMetadata } from '../metadata';
import { PrivacyChoices } from './privacy-choices';

export const metadata = docMetadata({
  title: 'Privacy',
  description: 'What Beat Bogey keeps, what stays on your phone, and how to switch counting off. Your GPS position is never sent to us.',
  path: '/privacy',
});

export default function Privacy() {
  return (
    <>
      <h1>Privacy</h1>
      <p className="fine">In effect from January 2, 2027</p>
      <p>Short version: play without an account and your scores stay on your device. Make one and we keep your scores so you don’t lose them. We count how the app gets used, and Meta helps us see if our ads work, unless you <a href="#choices">switch that off</a>. There are no ads in the app, and nobody pays us for anything about you.</p>
      <p>Using the iPhone app? <a href="#iphone">Here’s what’s different</a>.</p>
      <h2>Without an account</h2>
      <p>Your scores, shots, clubs, tees, settings and saved courses stay in your browser, on your device. We can’t see them, unless you share a round with friends. Clear the browser’s data and they’re gone.</p>
      <h2 id="friends">Playing with friends</h2>
      <p>Names and scores you type in for friends stay on your device, until you tap “Share the round” or join a friend’s. Then we keep that round’s card: the course, the day, which holes you’re playing, everyone’s scores, the name typed for each player, and a random number for each phone. You don’t need an account, and we don’t note it if you have one.</p>
      <p>Anyone with the code or the link can see the card and change it, so only give it to people you’re playing with. A first name or a nickname is enough. If you add somebody else, check it’s OK with them.</p>
      <p>We delete the card after a week. Every phone that joined keeps its own copy. Take a player off the card and their name and scores come off ours too. So nobody can guess codes, we keep a scrambled form of the internet address behind wrong ones, and behind new rounds, for about an hour.</p>
      <h2 id="requests">Requesting a course</h2>
      <p>When you request a course, we keep its name, its town, the day, and a random number for your browser, so one phone counts once. You don’t need an account, and we don’t note it if you have one. The number is only for this. It isn’t the one we count players with, and it works the same with Analytics off, because you asked us for something. We aren’t told where you are.</p>
      <p>Anyone can look up how many people want each course on our own list, but not who. A name you typed in yourself only shows to the person who runs Beat Bogey, so type nothing but the course.</p>
      <p id="course-email"><b>Your email, if you leave it.</b> You can ask for an email when your course is in. You don’t have to, and requests work the same without it. We keep the address with that phone’s requests and use it for that and nothing else: one email for each course you asked for, once it’s ready to play. No news, no ads, and it doesn’t go to PostHog or Meta. It isn’t tied to an account, even if you have one with the same address.</p>
      <p>We delete the address when the last course you’re waiting for is in and we’ve told you, when you’ve found it in the app first, when you take back your last request, or a year after your phone last sent it. To take it back sooner, tap “Change or remove my email” under your requests, or use the link in our email if you’re still waiting for another course. Or write to us. So nobody hears about the same course twice, we keep a scrambled note that it was sent, for up to two years. We can’t read an address out of it.</p>
      <p>Take a request back and we delete it. The rest go a year after your phone last sent them. So nobody can make up requests, we keep a scrambled form of the internet address for about an hour. The courses you asked for, and the email if you left one, are also kept on your device, so the app can tell you when one gets in.</p>
      <h2 id="rating">What you think of the app</h2>
      <p>At the end of a round the app may ask how it was, with one to five stars, and whether you’d rather have it as an iPhone app. You don’t have to answer: tap Done. If you do, we keep your answers, the day, and a random number for your browser, so one phone counts once. You don’t need an account, and we don’t note it if you have one. The number is only for this, and it isn’t the one we count players with. The course, your scores and where you are don’t come with it. It works the same with Analytics off, because you’re telling us something yourself.</p>
      <p>Answer again and the new answer takes the old one’s place. We delete answers a year after your phone last sent them. So nobody can make them up, we keep a scrambled form of the internet address for about an hour. Your answers are also kept on your device, so the app doesn’t ask twice.</p>
      <h2>Your location</h2>
      <p>Your device works out the yardages itself. Your GPS position is never sent to us, with or without an account. The app remembers roughly where you last were, only on your device, so it can list nearby courses first.</p>
      <p>Before you tap “Near me”, the course list starts from the area your internet connection seems to be in, usually a city and sometimes the wrong one. Vercel, who runs our website, works that out from your internet address. We use it to put that list in order, and we don’t save it.</p>
      <p>If you let it measure your shots, it also remembers the spots you hit from on each hole, and the club when you say which. Those stay on your device too, and an account doesn’t send them. They go when you delete the round or sign out, and you can switch it off in Settings.</p>
      <p>Two of the companies below, PostHog and Meta, can guess the city you’re in from your internet address, like any website can. They never get your GPS position, your shots or the course you’re playing.</p>
      <h2>With an account</h2>
      <p>We keep:</p>
      <ul>
        <li>Your name and email address, and your password in a scrambled form nobody can read back.</li>
        <li>Your rounds: the course, the day and time, your scores, which holes you set out to play, whether the round counts for your handicap and the leaderboard, and the tee rating and pars if you typed them in.</li>
        <li>Your club yardages, and whether you’re on the leaderboard.</li>
        <li>For each login, the internet address and the kind of browser. We also count tries from an internet address, to stop password guessing.</li>
      </ul>
      <p>That’s for running your account and the leaderboard, and nothing else. Your name, email, password, scores and clubs don’t go to PostHog or Meta.</p>
      <h2 id="news">News from us</h2>
      <p>Now and then we may write to everyone who plays, about new courses or features. It shows up in the app. We don’t email you about it.</p>
      <p>Your phone only gets a notification if you turn that on, under You, then News. Then we keep the address your browser gives us for it, and the keys that scramble what we send, so only your phone can read it. They aren’t tied to your account. The notification travels through the service of the company behind your browser: Apple, Google, Mozilla or Microsoft. Turn it off in the same place and we delete them.</p>
      <h2>Who can see it</h2>
      <p id="shown"><b>Your friends:</b> if you open someone’s friend link or trade codes with them, you each see the other’s name, the ball marker they picked and the rounds they choose to show: the course, the day, the scores and the note they add. Nothing is shown until you say so, and you can take a round back or remove a friend any time. We keep who your friends are, your code, your marker and your notes until you delete your account.</p>
      <p><b>Other players:</b> if you’re on the leaderboard, everyone with an account can see your name and scores. It’s a box on the sign-up form, and it’s already ticked when you join with an invite. You can turn it off any time under You, then your account. Your email never shows.</p>
      <p><b>Friends in a round you share:</b> they see the names and scores on that round’s card, and so does anyone they give the code to.</p>
      <p><b>The person who runs Beat Bogey:</b> they can see names, email addresses and how many rounds each person has saved, and they look after the database. They can remove an account, or make a link for a new password when someone forgets theirs. They can’t see your password. They can get a notification when someone starts playing, which doesn’t say who, and when someone makes an account, with the name that’s on it. They see how many people want each course, how many of them left an email, and any course names people typed, but the app doesn’t show them who. They also see how many people gave the app each number of stars, and how many would rather have an iPhone app, but not who.</p>
      <h2>Companies we rely on</h2>
      <ul>
        <li><b>Vercel</b> runs the website. Like any web host, it sees your internet address and what your browser asks for, including the courses you download.</li>
        <li><b>Neon</b> stores the database, with accounts, shared rounds, course requests, the emails left with them, and what people think of the app.</li>
        <li><b>Resend</b> sends the email when someone asks for a new password, and when a course is in for someone who asked us to write. It gets the email address and the email itself, and keeps a copy for about 30 days. It also receives the mail you send to hello@beatbogey.com, and keeps it there for us to read.</li>
        <li><b>The National Weather Service</b> gives us the wind. Your browser asks it about the courses you play or save, so it sees your internet address and where those courses are. It isn’t told where you are.</li>
        <li><b>Apple, Google, Mozilla or Microsoft</b> deliver notifications, if you turned them on. They can’t read them.</li>
        <li><b>PostHog</b> and <b>Meta</b> count how the app gets used. <a href="#count">What they get</a> is below.</li>
      </ul>
      <p>We’d also hand over what the law makes us hand over.</p>
      <h2 id="iphone">The iPhone app</h2>
      <p>The iPhone app has no ads, no cookies, and nothing from Meta. It never records your screen. The parts of this page about recordings, advertising and cookies are about the website.</p>
      <p id="iphone-count"><b>Counting, only if you say yes.</b> The app asks once if it may count how it gets used. Until you say yes it counts nothing, and it works the same if you say no. If you say yes, PostHog gets a note when someone opens the app or one of its screens, makes an account, gets a course, starts practice, the simulator, the range or putting, starts a round, gets to 9 or 18 holes, finishes, adds a friend, shares or joins a round’s card, or uses one of the app’s features: only which one, never how it came out.</p>
      <p>With each note go a random number for your phone, the version of the app and of iOS, and which ad or link brought you, if we know. If you open the app with the button on our website, the website’s own number and that ad or link come along, so a visit and a round count as one person. We ask PostHog not to keep your internet address or work out where you are. It never gets your name, email, scores, shots, position or which course. The number isn’t tied to your account, and none of it goes to Meta or is used to show you ads.</p>
      <p>To change your mind, open You, then Settings, and use “Count how I use the app”. Off stops it right away and throws away the number on your phone. It can’t take back what was counted before. Versions of the app before this one don’t ask, and count nothing.</p>
      <p><b>While it’s a beta,</b> it comes through TestFlight, Apple’s app. Apple tells us that someone joined, how often the app gets opened, and when it crashes. If you send feedback from TestFlight, we get what you put in it.</p>
      <p><b>What stays on your phone:</b> your GPS position, the spots you hit from and the club you hit, your tees, your home course, settings and saved courses. So do your simulator rounds, your best shots on the range, and the speed and direction of your putts. Your scores and clubs stay there too, unless you make an account. Scores also leave the phone if you share a round’s card with friends, and the number of putts if you invite them to a putting game. If you back up your iPhone, the backup can hold a copy.</p>
      <p><b>Friends:</b> with an account you can add friends by link or code. Opening a friend’s link in the app adds them right away, and you can undo it there. They see <a href="#shown">what you choose to show</a>. The app asks after each round, unless you pick Always. If you turn on “Follow me live”, they see a round’s scores while you play it. They never see where you are. It’s all under You, Settings, then “Who sees what”.</p>
      <p id="iphone-notifications"><b>Notifications, only the ones you turn on.</b> You pick them under You, then Settings: when a friend finishes a round they show you or adds you, and news from us. Then we keep the address Apple gives your phone for them. For friends’ ones it’s tied to your account, and for news alone it isn’t. Apple delivers them and could read them. So when you show friends a round, your name, the course and your score go through Apple to the friends who turned this on. Turn them all off and we delete the address.</p>
      <p><b>Stars after a round:</b> the app may ask how it was. If you tap one to five stars, we get the stars, the day and a random number made only for that, so one phone counts once. It doesn’t say which course, your scores or who you are. <a href="#rating">The rest is above</a>.</p>
      <p><b>Location:</b> the app asks to use it while you’re using the app, for your yards and to find the course you’re at. During a round it keeps measuring with the phone locked, so the yardages on your Lock Screen stay right. It stops when you end the round. We never get your position. You can switch it off in your iPhone’s Settings and still play, with yardages from the tee.</p>
      <p><b>Launch monitors:</b> the app only asks for Bluetooth when you connect a Garmin R10. Another launch monitor can send its shots over your own Wi-Fi. Either way they go straight to your phone. We never get them, and the app doesn’t send them to Garmin or anyone else.</p>
      <p><b>Microphone:</b> only if you turn on “Hey Sim”, to change clubs in a simulator round or turn your aim when you putt. Your iPhone works out the words by itself. No sound is kept or sent.</p>
      <p><b>Camera:</b> to scan a friend’s code, and to watch your ball and putter when you putt at home. Your phone works out the numbers by itself. No picture is kept or sent. If you pick a picture of a code instead, the app only gets that one, reads it on your phone and doesn’t keep it. The app makes no videos.</p>
      <p><b>Photos:</b> only to save the picture of your round, when you ask it to. The app can’t see the ones you have.</p>
      <p><b>Who else is involved:</b> Vercel, Neon and Resend, as above. The National Weather Service gets the course’s location for the wind. The U.S. Geological Survey gets the course’s area for its aerial photo. Apple gets the area on screen when you open the satellite view, and delivers notifications if you turned them on. Each of them sees your internet address. We expect every company that handles your data for us to protect it at least as well as this page says.</p>
      <p><b>Deleting it:</b> open You, then Settings, tap Account, then Delete my account. Your name, email, rounds, clubs, friends and logins go right away. Backups can hold them a little longer. Cards you shared go after a week. Course requests and stars go after a year. You can take a request back sooner. News notifications aren’t part of your account, so turn those off in Settings.</p>
      <h2 id="count">What we count</h2>
      <p>We’d like to know if people get from the first screen to a finished round. So the app notes when someone:</p>
      <ul>
        <li>opens the app or leaves it, or sees the first screen, and which button they pick there</li>
        <li>makes an account</li>
        <li>opens a screen, like the scorecard or the leaderboard</li>
        <li>gets a course, opens one, or starts practice</li>
        <li>starts a round, gets to 9 or 18 holes, or finishes</li>
        <li>adds a friend to a round, shares one or joins one</li>
        <li>uses one of the app’s features, like Record a shot, the green slopes or the wind. Only which feature, at most once every ten minutes for each, and never how it came out</li>
        <li>sees how to put the app on their home screen, or an invite to try our iPhone app, and whether they do it, skip it or leave</li>
        <li>opens our page about putting at home: on an iPhone, an Android phone or something else, whether an ad on Facebook or Instagram brought them, which question they open, whether they get to the steps, and whether they tap through to TestFlight or to the website</li>
      </ul>
      <p>It doesn’t note which course, your scores, your shots, your GPS position, your name, your friends’ names or your email. If you have no signal, the note waits on your device and goes later.</p>
      <p id="recordings"><b>We may record how you use Beat Bogey on the web.</b> PostHog can play a visit back to us, so we see where people get stuck. That goes for every page and screen, with or without an account, and for the app once it’s on your home screen. We record some visits, not all of them.</p>
      <p>The recording shows which screens you open, our own words and buttons, where you tap and how you scroll. Your device takes the rest out before anything is sent: the courses, the yardages, your scores and stats, your clubs and tees, your name, your friends’ names, your email, and everything you type. In the recording they’re stars or blank. The map and the 3D hole are an empty space. When you pick a course, tees, a score, a club or stars for the app, it doesn’t show which one. Your GPS position is never in it.</p>
      <p>It goes with the same random number as the rest of what we count, not with your account. With no signal it waits while the app is open, and it’s gone if you close it. We don’t record anyone outside the US, or visits that start from an invite or a password link. PostHog deletes a recording after 30 days. To stop it, switch off Analytics <a href="#choices">below</a>. If you picked your settings when we only recorded the first screens, we ask you again before we record more.</p>
      <ul>
        <li><b>PostHog</b> gets all of those, to show us how the app is used. It also gets the kind of browser, device and screen, the site or ad that sent you here, your internet address, whether you’re in a browser, on your home screen or inside another app, and a random number that stands for your browser. That number isn’t tied to your account. We remember which site or ad first brought you, so a round next week still counts for it. The number and that note come along when you put the app on your home screen, go from Facebook’s or Instagram’s browser to Safari or Chrome, or open the iPhone app with our button. The iPhone app only uses them if you <a href="#iphone-count">say yes there</a>.</li>
        <li><b>Meta</b>, the company behind Facebook and Instagram, gets six of them, to show us if our ads work: you saw the first screen, picked “Use it in your browser”, made an account, started a round, saw our page about putting at home, or tapped its button for the iPhone beta. It also gets your internet address, your kind of browser and screen, and the ad you tapped. Meta can match that to your Facebook or Instagram account and use it for ads, as its <a href="https://www.facebook.com/privacy/policy/" rel="noopener">own policy</a> says. California law calls that “sharing”.</li>
        <li><b>We</b> keep a count of our own, to see how many people play and whether they come back: a random number for your browser, the days it opened the app, how many rounds it started and finished on each, whether the app is on your home screen, and which of our messages it showed. It isn’t tied to your account, and we don’t keep it with PostHog’s number. So nobody can make up players, we also keep a scrambled form of your internet address for about an hour.</li>
      </ul>
      <p>Outside the US, Meta gets nothing, PostHog keeps nothing on your device, and we keep no count of our own. We go by your device’s time zone. A visit that starts from an invite or a password link isn’t counted at all.</p>
      <h2 id="choices">Your privacy choices</h2>
      <PrivacyChoices />
      <p>Analytics and advertising are on when you first open the app. A banner says so, and its “Change settings” button has these same switches. Turning one off stops it right away in this browser, and clears what it kept on your device. Everything else works the same. You can change it here any time.</p>
      <p>These switches are for this browser. The iPhone app has its own, under You, then Settings.</p>
      <p>It can’t take back what was counted before you switched it off. Do it once in each browser you use. If you clear the browser’s data, we’ll ask again.</p>
      <p>If your browser sends a Global Privacy Control or “Do Not Track” signal, we take that as a no, and none of it runs.</p>
      <h2>Cookies</h2>
      <p><b>Necessary.</b> These are ours. One is only there once you log in, and keeps you logged in until you’ve been away for 90 days. On an iPhone or iPad, a few more help Beat Bogey move from the browser to your home screen. They hold a copy of your rounds, clubs, tees, shots, settings, saved courses, courses you asked for and the email you left with them, what you said about the app and rounds with friends, and, with Analytics on, the random numbers it uses and what first brought you, for a week at most. Only the app on your device opens that copy, and it isn’t sent to us. A small one that is sent says how many pieces the copy has and what you picked in the cookie settings.</p>
      <p><b>Analytics.</b> PostHog uses no cookies. It keeps a random number in your browser’s storage, so it can tell two visits from the same browser, with a note of which site or ad first brought you. The iPhone app has no cookies. Our own count keeps another one there.</p>
      <p><b>Advertising.</b> Meta sets up to two, <code>_fbp</code> and <code>_fbc</code>, to recognize your browser and the ad you tapped.</p>
      <p>Switching a kind off removes what it kept. Your choice itself stays in your browser’s storage, so we don’t keep asking.</p>
      <h2>Deleting it</h2>
      <p>You can delete your account yourself, under You, then your account. Your name, email, rounds, clubs and logins come out of our database right away. Backups can hold them a little longer. Another device you logged in on keeps its own copy until you sign out there. News notifications aren’t part of your account, so turn those off under You, then News.</p>
      <p>If you delete just one round, it leaves your history and the leaderboard right away. It stays in our database, marked as deleted, until you delete your account.</p>
      <h2>Children</h2>
      <p>Accounts are for people 13 and older. If we learn that a younger child made one, we’ll delete it.</p>
      <h2>Changes</h2>
      <p>If this page changes, the date at the top changes with it.</p>
      <h2>Questions</h2>
      <p>Write to <a href="mailto:hello@beatbogey.com">hello@beatbogey.com</a>.</p>
      <Watched />
    </>
  );
}
