/** Shared master mark. Product headings and talent names keep their own readable type. */
export default function BrandLogo({reversed=false}:{reversed?:boolean}){
 return <span className={'tach-logo'+(reversed?' tach-logo-reversed':'')} role="img" aria-label="TakeaChefHome.com — The Culinary Exchange"><img src="/brand/takeachefhome-approved-wordmark.png" alt="" width="2012" height="782" decoding="async" aria-hidden="true"/></span>;
}
