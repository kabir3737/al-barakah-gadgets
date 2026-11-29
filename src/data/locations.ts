/** Bangladesh divisions and their districts (64 districts, official list). */
export interface Division {
  name: string
  districts: string[]
}

export const divisions: Division[] = [
  { name: 'Dhaka', districts: ['Dhaka', 'Gazipur', 'Narayanganj', 'Tangail', 'Kishoreganj', 'Manikganj', 'Munshiganj', 'Narsingdi', 'Faridpur', 'Gopalganj', 'Madaripur', 'Rajbari', 'Shariatpur'] },
  { name: 'Chattogram', districts: ['Chattogram', "Cox's Bazar", 'Cumilla', 'Brahmanbaria', 'Chandpur', 'Feni', 'Lakshmipur', 'Noakhali', 'Rangamati', 'Bandarban', 'Khagrachari'] },
  { name: 'Khulna', districts: ['Khulna', 'Bagerhat', 'Satkhira', 'Jashore', 'Jhenaidah', 'Magura', 'Narail', 'Kushtia', 'Chuadanga', 'Meherpur'] },
  { name: 'Rajshahi', districts: ['Rajshahi', 'Bogura', 'Pabna', 'Sirajganj', 'Naogaon', 'Natore', 'Chapainawabganj', 'Joypurhat'] },
  { name: 'Barishal', districts: ['Barishal', 'Bhola', 'Patuakhali', 'Pirojpur', 'Barguna', 'Jhalokati'] },
  { name: 'Sylhet', districts: ['Sylhet', 'Moulvibazar', 'Habiganj', 'Sunamganj'] },
  { name: 'Rangpur', districts: ['Rangpur', 'Dinajpur', 'Nilphamari', 'Kurigram', 'Lalmonirhat', 'Gaibandha', 'Thakurgaon', 'Panchagarh'] },
  { name: 'Mymensingh', districts: ['Mymensingh', 'Jamalpur', 'Netrokona', 'Sherpur'] },
]

export const districtsFor = (division: string): string[] =>
  divisions.find((d) => d.name === division)?.districts ?? []
