// Importeres først i testene som regner med lokal dato: Solblikk bruker telefonens tidssone,
// og stedene i testene ligger i Norge. Settes før noen Date lages.
process.env.TZ = 'Europe/Oslo';
