import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
    const permissions = [
        ['institution.read', 'Read institution metadata'],
        ['institution.manage', 'Manage institution lifecycle and settings'],
        ['user.invite', 'Invite institution users'],
        ['role.assign', 'Assign membership roles'],
        ['academic.manage', 'Manage academic structure'],
        ['audit.read', 'Read institution audit logs'],
    ];
    for (const [key, description] of permissions) {
        await prisma.permission.upsert({
            where: { key },
            update: { description },
            create: { key, description },
        });
    }
    for (const key of ['super_admin', 'school_admin', 'department_admin', 'lecturer', 'student', 'user', 'research_supervisor', 'researcher']) {
        const existing = await prisma.role.findFirst({ where: { institutionId: null, key } });
        if (!existing) {
            await prisma.role.create({
                data: {
                    key,
                    name: key.replace('_', ' ').replace(/\b\w/g, (char) => char.toUpperCase()),
                    isSystem: true,
                },
            });
        }
    }
    await prisma.institution.upsert({
        where: { shortCode: 'UNN' },
        update: {},
        create: {
            name: 'University of Nigeria Nsukka',
            shortCode: 'UNN',
            country: 'Nigeria',
            timeZone: 'Africa/Lagos',
            status: 'ACTIVE',
        },
    });
}
main()
    .catch((error) => {
    console.error(error);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
