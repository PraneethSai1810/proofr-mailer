from pydantic import BaseModel, Field


class Education(BaseModel):
    institution: str = Field(max_length=200)
    degree: str = Field(default="", max_length=200)
    field: str = Field(default="", max_length=200)
    year: str = Field(default="", max_length=20)


class Experience(BaseModel):
    company: str = Field(max_length=200)
    role: str = Field(default="", max_length=200)


class Project(BaseModel):
    name: str = Field(max_length=200)
    description: str = Field(default="", max_length=400)
    tech: list[str] = Field(default_factory=list, max_length=15)


class Profile(BaseModel):
    name: str = Field(default="", max_length=120)
    city: str = Field(default="", max_length=100)
    education: list[Education] = Field(default_factory=list, max_length=10)
    experience: list[Experience] = Field(default_factory=list, max_length=15)
    projects: list[Project] = Field(default_factory=list, max_length=10)
    skills: list[str] = Field(default_factory=list, max_length=40)
    interests: list[str] = Field(default_factory=list, max_length=20)
    target_sectors: list[str] = Field(default_factory=list, max_length=10)
    target_roles: list[str] = Field(default_factory=list, max_length=10)
    about: str = Field(default="", max_length=1000)