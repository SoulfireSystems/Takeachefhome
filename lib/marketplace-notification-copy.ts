export const notificationTitles:Record<string,string> = {
  "request_saved": "Your request is saved",
  "new_request": "New connected marketplace request",
  "new_message": "New marketplace message",
  "quote_received": "You received a new quote",
  "quote_accepted": "Your quote was accepted",
  "quote_declined": "Your quote was declined",
  "request_completed": "A request was marked completed",
  "request_closed": "A request was closed",
  "payment_verified": "Your connection payment was verified",
  "payment_refunded": "Your connection refund was verified",
  job_application: "New job or shift application",
  job_withdrawn: "An applicant withdrew",
  job_published: "Your opening is published",
  job_shortlisted: "You were shortlisted",
  job_declined: "Your application was not selected",
  job_selected: "You were selected for an opening",
  job_closed: "An opening you applied for has closed",
  prep_saved: "Your prep request is saved",
  prep_request: "You received a prep request",
  prep_quote: "You received a prep quote or revision",
  prep_accepted: "Your prep quote was accepted",
  prep_declined: "Your prep quote was declined",
  prep_started: "Your prep order is in progress",
  prep_ready: "Your prep order is ready",
  prep_completed: "Your prep order was marked completed",
  prep_cancelled: "A prep request was cancelled"
};
export type NotificationLane='requests'|'inbox'|'jobs'|'employer'|'prep_orders'|'prep_desk';
const paths:Record<NotificationLane,string>={requests:'/marketplace-requests',inbox:'/marketplace-requests?view=inbox',jobs:'/talent/board',employer:'/talent/employer',prep_orders:'/prep-your-shift/orders',prep_desk:'/prep-your-shift/desk'};
export function notificationPath(lane:string){return Object.prototype.hasOwnProperty.call(paths,lane)?paths[lane as NotificationLane]:paths.requests;}
