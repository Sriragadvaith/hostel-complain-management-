export const catalog:Record<string,string[]>={
Laundry:['Washing machine not working','Machine displaying error','Clothes stuck inside machine','Water supply unavailable','Washing machine leakage','Dryer malfunction'],
Mess:['Poor food quality','Food hygiene','Contaminated food','Insufficient food','Unclean plates','Drinking water problems','Dining hall cleanliness','Food availability','Menu complaints'],
Housekeeping:['Room cleanliness','Bathroom cleanliness','Corridor cleanliness','Garbage collection','Bad smell','Mosquitoes','Pest control','Blocked toilets'],
Plumbing:['Water leakage','Broken taps','Blocked drainage','No water supply','Water pressure problems','Overflowing tanks','Bathroom pipe damage'],
Electrical:['Fan malfunction','Light failure','Power outage','Damaged switches','Charging socket problems','Electrical sparks','Exposed wiring'],
Internet:['Wi-Fi unavailable','Slow internet','Router failure','Login problems','Network coverage issues'],
Furniture:['Broken beds','Damaged furniture','Desk or chair damage','Cupboard or locker repair'],
Infrastructure:['Broken beds','Damaged furniture','Door lock problems','Window damage','Ceiling leakage','Wall damage','Lift malfunction'],
Personal:['Roommate discomfort','Roommate conflicts','Personal difficulties','Room change request','Noise disturbances','Feeling unsafe','Bullying','Ragging','Harassment','General personal concerns'],
Sanitation:['Blocked toilets','Sewage overflow','Waste disposal'],Other:['Other']};
export const departmentFor=(category:string)=>category==='Internet'?'IT':category==='Furniture'?'Infrastructure':category==='Personal'?'Warden':category;
export const agentNames=['Triage','Routing','Priority','Investigation','Dispatch','Monitoring','Escalation','Verification','Permission Assistance','Intelligence'];
