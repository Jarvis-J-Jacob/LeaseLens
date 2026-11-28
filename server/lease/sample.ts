/**
 * Sample agreement used by the "Try a sample agreement" button.
 * The server returns a saved analysis for this exact text, so the sample
 * never waits for an AI request.
 */
export const SAMPLE_AGREEMENT = `RENTAL AGREEMENT

This Rental Agreement is made on 1 April 2026 between Mr. Suresh Rao (the Landlord), residing at No. 14, 3rd Cross, Indiranagar, Bengaluru 560038, and Ms. Ananya Iyer (the Tenant), for Flat 2B, No. 14, 3rd Cross, Indiranagar, Bengaluru 560038.

1. TERM. The tenancy starts on 15 April 2026 for 11 months. This is a lock-in period of 11 months. If the tenant leaves the flat before the end of this period, the tenant forfeits the full security deposit.

2. RENT. The monthly rent is Rs. 35,000. The rent is due on or before the 5th day of each month. The tenant pays the rent by bank transfer to the landlord's account.

3. RENT INCREASE. The rent increases by 10% every 6 months during the tenancy and during any renewal of this agreement.

4. SECURITY DEPOSIT. The tenant pays a security deposit of Rs. 3,50,000, which is equal to 10 months of rent, before taking possession of the flat. The landlord holds this deposit without interest for the full term of the tenancy.

5. PAINTING. The tenant pays a painting charge of one month of rent (Rs. 35,000). The landlord deducts this amount from the security deposit at the end of the tenancy, in addition to any damage charges.

6. NOTICE. Either party may end the tenancy after the lock-in period by giving 2 months written notice. Notice sent by email to the other party is valid notice.

7. ENTRY. The landlord or the landlord's agent may enter the flat at any time without notice, to inspect the flat or to show the flat to other people.

8. REPAIRS. The tenant pays for all repairs in the flat, including structural repairs, waterproofing, plumbing lines and electrical wiring.

9. MAINTENANCE. The tenant pays a monthly maintenance charge of Rs. 2,500 to the society, in addition to the monthly rent.

10. UTILITIES. The tenant pays for electricity, water and internet during the tenancy. The tenant gets the electricity connection transferred into the tenant's name within 15 days.

11. RETURN OF PROPERTY. The tenant must return all items in Annexure A in the same condition. The landlord deducts the cost of any damage from the deposit.

12. The landlord can keep the security deposit for 60 days after the tenant leaves the flat, to check for damage.

IN WITNESS WHEREOF the parties have signed this agreement on the date first written above.

Annexure A: Furniture and Fittings
1. 1 sofa (3-seater)
2. 1 double bed with mattress
3. 2 wardrobes
4. 1 dining table
5. 4 dining chairs
6. 1 refrigerator
7. 1 washing machine
8. 3 ceiling fans
9. 2 geysers
10. 1 TV unit`;

/** Compare text after removing spaces and newlines, so small formatting edits still match. */
export function isSampleAgreement(text: string): boolean {
  const clean = (value: string) => value.replace(/\s+/g, " ").trim();
  return clean(text) === clean(SAMPLE_AGREEMENT);
}
